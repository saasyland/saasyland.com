import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createMemoryHistory, createRoute, createRouter } from "@tanstack/react-router"
import { act, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { TranslationsProvider } from "~/src/providers/translations-provider"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import type { Feature } from "~/src/modules/_core/types/feature"

import { Route as RootRoute } from "~/src/routes/__root"

import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"
import { TestProviders } from "~/src/lib/testing/render/test-providers"

import { AffiliateReferral } from "~/src/presentation/components/custom/affiliates/affiliate-referral"

import { ROUTES } from "~/src/routes"

const fetchProgramId = vi.hoisted(() => vi.fn<() => Promise<string | undefined>>())

vi.mock(import("~/src/integrations/affonso/affonso.program"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, affonsoProgramQuery: { ...actual.affonsoProgramQuery, queryFn: fetchProgramId } }
})

const affiliateProgram = vi.hoisted(() => vi.fn<() => Feature["status"]>())

vi.mock(import("~/src/integrations/affonso/affonso.constants"), async (importOriginal) => {
  const constants = await importOriginal()

  return { AFFONSO: Object.defineProperty(constants.AFFONSO, "PROGRAM", { get: affiliateProgram }) }
})

const PROGRAM_ID = "cmh7q6ayf0000jz08program"
const PIXEL_SELECTOR = `script[src="${AFFONSO.PIXEL_URL}"]`
const REFERRAL_VISIT = "/?via=jane"
const PAGE_TEXT = "Page content"

const visit = (path: string): void => {
  renderWithRouter({ router: createTestRouter({ path }), ui: <AffiliateReferral /> })
}

const page = (path: string) => (
  <TestProviders queryClient={new QueryClient({ defaultOptions: { queries: { retry: false } } })} router={createTestRouter({ path })}>
    <AffiliateReferral />
    <p>{PAGE_TEXT}</p>
  </TestProviders>
)

const programId = (value: string | undefined) => fetchProgramId.mockReset().mockResolvedValue(value)

const renderRoot = async (path: string): Promise<void> => {
  Reflect.deleteProperty(RootRoute.options, "shellComponent")
  const home = createRoute({ component: () => <h1>Home page</h1>, getParentRoute: () => RootRoute, path: ROUTES.HOME })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createRouter({
    InnerWrap: TranslationsProvider,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
    routeTree: RootRoute.addChildren([home]),
  })

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await act(() => router.load())
}

beforeEach(() => {
  affiliateProgram.mockReturnValue(FEATURE.STATUS.AVAILABLE)
})

describe("affiliate referral", () => {
  it("asks the server nothing and loads no script on a visit without a referral", () => {
    const getProgramId = programId(PROGRAM_ID)
    visit("/blog?utm_source=newsletter")

    expect(getProgramId).not.toHaveBeenCalled()
    expect(document.querySelector(PIXEL_SELECTOR)).toBeNull()
  })

  it.each(AFFONSO.REFERRAL_PARAMS)("recognises ?%s= as a referral and loads nothing where no program is configured", async (param) => {
    const getProgramId = programId(undefined)
    visit(`/blog?${param}=jane`)

    await waitFor(() => {
      expect(getProgramId).toHaveBeenCalledOnce()
    })

    expect(document.querySelector(PIXEL_SELECTOR)).toBeNull()
  })

  it("asks the server nothing and loads no script while the programme is arriving, even on a referral", () => {
    affiliateProgram.mockReturnValue(FEATURE.STATUS.ARRIVING)
    const getProgramId = programId(PROGRAM_ID)
    visit("/?via=jane")

    expect(getProgramId).not.toHaveBeenCalled()
    expect(document.querySelector(PIXEL_SELECTOR)).toBeNull()
  })

  it("asks the server nothing while the Worker renders a referral visit", () => {
    const getProgramId = programId(PROGRAM_ID)

    expect(renderToString(page(REFERRAL_VISIT))).not.toContain(AFFONSO.PIXEL_URL)
    expect(getProgramId).not.toHaveBeenCalled()
  })

  it("hydrates a prerendered page on a referral visit without a mismatch, and asks for the programme only then", async () => {
    const getProgramId = programId(undefined)
    const container = document.createElement("div")
    document.body.replaceChildren(container)
    container.innerHTML = renderToString(page(ROUTES.HOME))
    const onRecoverableError = vi.fn<() => void>()

    const root = hydrateRoot(container, page(REFERRAL_VISIT), { onRecoverableError })

    await waitFor(() => {
      expect(getProgramId).toHaveBeenCalledOnce()
    })

    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(container).toHaveTextContent(PAGE_TEXT)

    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it("keeps the page and loads no script when the programme request fails", async () => {
    const getProgramId = fetchProgramId.mockReset().mockRejectedValue(new Error("network"))
    render(page(REFERRAL_VISIT))

    await waitFor(() => {
      expect(getProgramId).toHaveBeenCalledOnce()
    })

    expect(screen.getByText(PAGE_TEXT)).toBeVisible()
    expect(document.querySelector(PIXEL_SELECTOR)).toBeNull()
  })

  it("loads Affonso's script with the program ID and the published cookie duration", async () => {
    programId(PROGRAM_ID)
    visit("/?via=jane")

    await waitFor(() => {
      expect(document.querySelector(PIXEL_SELECTOR)).not.toBeNull()
    })
    const script = document.querySelector(PIXEL_SELECTOR)

    expect(script).toHaveAttribute("data-affonso", PROGRAM_ID)
    expect(script).toHaveAttribute("data-cookie_duration", String(AFFONSO.TERMS.COOKIE_DAYS))
    expect(script).toHaveAttribute("async")
  })

  it("is mounted by the root route beside every page", async () => {
    vi.spyOn(globalThis, "scrollTo").mockReturnValue()
    stubMatchMedia(() => false)
    const getProgramId = programId(undefined)

    await renderRoot("/?via=jane")

    await waitFor(() => {
      expect(getProgramId).toHaveBeenCalledOnce()
    })
  })
})
