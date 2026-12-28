import {
  RouterContextProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
} from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { markupOf } from "~/src/lib/testing/lib/skeleton"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { HomePending } from "~/src/presentation/components/custom/landing-page/home-pending"
import {
  expectMarketingSkeleton,
  renderMarketingPending,
} from "~/src/presentation/components/custom/page/__test__/fixtures/marketing-pending"
import { MarketingPending } from "~/src/presentation/components/custom/page/marketing-pending"

const renderPendingPage = async ({ underHeader }: { readonly underHeader: boolean }) => {
  const root = createRootRoute()
  const page = createRoute({ getParentRoute: () => root, path: "/", staticData: { underHeader } })
  const router = createRouter({ history: createMemoryHistory({ initialEntries: ["/"] }), routeTree: root.addChildren([page]) })
  await router.load()

  render(
    <RouterContextProvider router={router}>
      <IntlProvider
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <MarketingPending />
      </IntlProvider>
    </RouterContextProvider>,
  )
}

describe("path-aware skeletons", () => {
  it("renders only the layout chrome at a path without a page skeleton", () => {
    const { container } = renderMarketingPending("/unknown")

    expect(container.firstElementChild).not.toBeNull()
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
  })

  it.each(["/", "/pl-PL"])("renders the landing page skeleton at %s", (path) => {
    expectMarketingSkeleton({ Page: HomePending, path })
  })
})

describe("the fixed site header", () => {
  it("starts the skeleton of a page below the header", async () => {
    await renderPendingPage({ underHeader: false })

    expect(screen.getByRole("main")).toHaveClass("pt-header")
  })

  it("lets the skeleton of a page that draws under the header start at the top, below the language suggestion bar when one shows", async () => {
    await renderPendingPage({ underHeader: true })

    expect(screen.getByRole("main")).not.toHaveClass("pt-header")
    expect(screen.getByRole("main")).toHaveClass("pt-locale-banner")
  })
})

const renderWithPageSkeletonIn = (chunk: Promise<{ readonly HomePending: typeof HomePending }>) => {
  const pendingComponent = lazyRouteComponent(() => chunk, "HomePending")
  const root = createRootRoute()
  const site = createRoute({ getParentRoute: () => root, id: "_site" })
  const marketing = createRoute({ getParentRoute: () => site, id: "_marketing" })
  const home = createRoute({ getParentRoute: () => marketing, path: "/", pendingComponent })
  const routeTree = root.addChildren([site.addChildren([marketing.addChildren([home])])])
  renderWithRouter({
    router: createTestRouter({ routeTree }),
    ui: (
      <IntlProvider
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <MarketingPending />
      </IntlProvider>
    ),
  })

  return pendingComponent
}

describe("a page skeleton built into the chunk of its page", () => {
  it("keeps the layout's skeleton on screen while that chunk loads", () => {
    renderWithPageSkeletonIn(Promise.withResolvers<{ readonly HomePending: typeof HomePending }>().promise)

    expect(screen.getByRole("main")).toBeEmptyDOMElement()
  })

  it("draws the page's skeleton inside the layout's once that chunk has loaded", async () => {
    const page = markupOf(<HomePending />)

    await act(async () => {
      await renderWithPageSkeletonIn(import("~/src/presentation/components/custom/landing-page/home-pending")).preload?.()
    })

    expect(screen.getByRole("main").innerHTML).toBe(page)
  })
})
