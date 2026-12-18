import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRouteWithContext, createRouter } from "@tanstack/react-router"
import { act, cleanup, render, screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { starCountQuery } from "~/src/integrations/github/github.star-query"
import { getTestMessages, getTestNamespace, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { messagesQueryOptions } from "~/src/integrations/use-intl/i18n.messages"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { COMPARED, NOTES, landingNotes } from "~/src/routes/__test__/fixtures/blog-notes"
import { Route as SiteRoute } from "~/src/routes/_site"
import { Route as MarketingRoute } from "~/src/routes/_site._marketing"
import { Route as PreviewRoute } from "~/src/routes/_site._marketing.preview.landing"

import { LANDING_NAMESPACES } from "~/src/data/landing"
import { LANDING_PREVIEW_MESSAGE } from "~/src/data/page-builder"

import { comparedPostsQuery } from "~/src/presentation/components/custom/blog/compared-posts"
import { landingNotesQuery } from "~/src/presentation/components/custom/landing-page/sections/notes-section"

import pagesLandingMessages from "~/messages/en-US/pages.landing.json"
import type { RouterContext } from "~/src/router"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/integrations/use-intl/i18n.messages"), async (original) => ({
  ...(await original()),
  preloadNamespaces: vi.fn(() => Promise.resolve()),
}))

class TestObserver {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}

const DRAFT_TITLE = "A draft headline"

const LANDING_RENDER_TIMEOUT_MS = 20_000

vi.setConfig({ testTimeout: LANDING_RENDER_TIMEOUT_MS })

const heroTitle = (): HTMLElement => screen.getByRole("heading", { level: 1 })

const gateDescription = (): HTMLElement => screen.getByText(pagesLandingMessages.gate.description)

type Role = (typeof ROLE_CODES)[keyof typeof ROLE_CODES]

const createPreviewRouter = (role: Role) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role }))
  queryClient.setQueryData(starCountQuery.queryKey, 1)
  queryClient.setQueryData(comparedPostsQuery(I18N.DEFAULT_LOCALE).queryKey, COMPARED)
  queryClient.setQueryData(landingNotesQuery(I18N.DEFAULT_LOCALE).queryKey, landingNotes(NOTES))
  const root = createRootRouteWithContext<RouterContext>()({ component: Outlet })
  Object.assign(SiteRoute.options, { getParentRoute: () => root, id: "_site" })
  Object.assign(MarketingRoute.options, { getParentRoute: () => SiteRoute, id: "_marketing" })
  Object.assign(PreviewRoute.options, { getParentRoute: () => MarketingRoute, id: ROUTES.PREVIEW.LANDING, path: ROUTES.PREVIEW.LANDING })

  const marketing = MarketingRoute.addChildren([PreviewRoute])

  return createRouter({
    context: { queryClient },
    defaultPendingMinMs: 0,
    history: createMemoryHistory({ initialEntries: [ROUTES.PREVIEW.LANDING] }),
    routeTree: root.addChildren([SiteRoute.addChildren([marketing])]),
  })
}

const renderPreview = async (role: Role = ROLE_CODES.ADMIN) => {
  const router = createPreviewRouter(role)
  await Promise.all(
    LANDING_NAMESPACES.map((namespace) =>
      router.options.context.queryClient.query({
        ...messagesQueryOptions({ locale: I18N.DEFAULT_LOCALE, namespace }),
        queryFn: () => getTestNamespace({ locale: I18N.DEFAULT_LOCALE, namespace }),
      }),
    ),
  )
  render(
    <QueryClientProvider client={router.options.context.queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={getTestMessages("en-US")} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())

  return router
}

const post = ({ data, origin = globalThis.location.origin }: { readonly data: unknown; readonly origin?: string }): void => {
  act(() => {
    globalThis.dispatchEvent(new MessageEvent("message", { data, origin }))
  })
}

const draftMessage = {
  draft: {
    messages: [["pages.landing", { hero: { title: DRAFT_TITLE } }]],
    sections: [{ kind: "gate" }, { kind: "retired" }, { kind: "hero" }],
  },
  type: LANDING_PREVIEW_MESSAGE.DRAFT,
}

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", TestObserver)
  vi.stubGlobal("ResizeObserver", TestObserver)
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ addEventListener: vi.fn(), matches: true, removeEventListener: vi.fn() })),
  )
  vi.stubGlobal("CSS", { supports: () => true })
  vi.stubGlobal("scrollTo", vi.fn())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("who opens the landing preview", () => {
  it.each([ROLE_CODES.ADMIN, ROLE_CODES.EDITOR])("opens it for the %s role, which may update pages", async (role) => {
    const router = await renderPreview(role)

    expect(router.state.matches.at(-1)?.routeId).toBe(PreviewRoute.id)
    expect(heroTitle()).toBeVisible()
  })

  it("stops a customer before the preview or its data loads", async () => {
    const router = await renderPreview(ROLE_CODES.CUSTOMER)

    expect(router.state.matches.map(({ routeId }) => routeId)).not.toContain(PreviewRoute.id)
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull()
  })
})

describe("the landing preview", () => {
  it("shows the landing page as it is and tells the page that frames it that it is ready", async () => {
    const ready = vi.spyOn(globalThis.parent, "postMessage")

    await renderPreview()

    expect(matchedText(heroTitle().textContent)).toBe(matchedText(pagesLandingMessages.hero.title.replaceAll(/<\/?accent>/gu, "")))
    expect(gateDescription()).toBeVisible()
    expect(ready).toHaveBeenCalledWith({ type: LANDING_PREVIEW_MESSAGE.READY }, globalThis.location.origin)
  })

  it("ignores a draft from another origin and a message that is no draft", async () => {
    await renderPreview()

    post({ data: draftMessage, origin: "https://example.com" })
    post({ data: { draft: { sections: "hero" }, type: LANDING_PREVIEW_MESSAGE.DRAFT } })
    post({ data: { type: LANDING_PREVIEW_MESSAGE.READY } })

    expect(heroTitle()).not.toHaveTextContent(DRAFT_TITLE)
    expect(gateDescription()).toBeVisible()
  })

  it("renders a draft from the site itself: its sections in its order, without a kind the registry lacks, and its copy", async () => {
    await renderPreview()

    post({ data: draftMessage })

    expect(within(screen.getByRole("main")).getAllByRole("heading", { level: 2 })).toHaveLength(1)
    expect(heroTitle()).toHaveTextContent(DRAFT_TITLE)
    expect(gateDescription().compareDocumentPosition(heroTitle())).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})
