import { type JSX, Suspense } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createRootRoute, createRoute } from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import { DocsLayout } from "fumadocs-ui/layouts/docs"
import { RootProvider } from "fumadocs-ui/provider/tanstack"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test"

import { preloadChangelogContent } from "~/src/integrations/fumadocs/fumadocs.changelog-content"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { createTestRouter } from "~/src/lib/testing/render/render"

import { ChangelogPageContent } from "~/src/presentation/components/custom/changelog/changelog-page-content"

import changelogPageMessages from "~/messages/en-US/components.custom.changelog-page.json"
import { ROUTE_IDS } from "~/src/routes"

const PATH = "en-US/2.mdx"
const PAGE = {
  description: "Page 2 of 3 of the changelog.",
  title: "Changelog, page 2",
  toc: [
    { depth: 2, title: "November 2026", url: "/docs/project/changelog#2026-11" },
    { depth: 3, title: "Monday, November 30", url: "/docs/project/changelog#2026-11-30" },
    { depth: 3, title: "Friday, November 27", url: "#2026-11-27" },
  ],
}

beforeEach(() => {
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] })
  stubMatchMedia(() => false)
})

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "getAnimations")
})

const ChangelogPage = (): JSX.Element => (
  <IntlProvider
    locale={I18N.SUPPORTED_LOCALE.EN_US}
    messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
    timeZone={I18N.DEFAULT_TIMEZONE}
  >
    <RootProvider theme={{ enabled: false }}>
      <DocsLayout tree={{ children: [], name: "Docs" }}>
        <Suspense>
          <ChangelogPageContent />
        </Suspense>
      </DocsLayout>
    </RootProvider>
  </IntlProvider>
)

const renderPage = (path: string) => {
  const rootRoute = createRootRoute()
  const pageRoute = createRoute({
    component: ChangelogPage,
    getParentRoute: () => rootRoute,
    loader: () => ({ ...PAGE, path }),
    path: ROUTE_IDS.DOCS.PROJECT.CHANGELOG.PAGE,
  })

  return render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider
        router={createTestRouter({ path: "/_site/docs/project/changelog/page/2", routeTree: rootRoute.addChildren([pageRoute]) })}
      />
    </QueryClientProvider>,
  )
}

describe(ChangelogPageContent, () => {
  it("renders an older page of the changelog in the docs article with its title, its description, its days and the list of every day", async () => {
    await preloadChangelogContent(PATH)
    renderPage(PATH)

    await expect(screen.findByRole("heading", { level: 1, name: PAGE.title })).resolves.toBeInTheDocument()
    expect(screen.getByRole("article")).toHaveAttribute("id", ELEMENT_IDS.DOCS_CONTENT)
    expect(screen.getByText(PAGE.description)).toBeInTheDocument()
    expect(screen.getByText("Changes of page 2")).toBeInTheDocument()
    expect(screen.getAllByText(changelogPageMessages.allDays).length).toBeGreaterThan(0)
    expect(screen.getAllByRole("link", { name: "Monday, November 30" }).at(0)).toHaveAttribute("href", "/docs/project/changelog#2026-11-30")
    expect(screen.getAllByRole("link", { name: "Friday, November 27" }).at(0)).toHaveAttribute("href", "#2026-11-27")
    expect(screen.queryByRole("link", { name: "Days of page 2" })).not.toBeInTheDocument()
  })

  it("loads a page that its route did not preload while its section waits", async () => {
    await act(() => renderPage("en-US/3.mdx"))

    await expect(screen.findByText("Changes of page 3")).resolves.toBeInTheDocument()
  })
})
