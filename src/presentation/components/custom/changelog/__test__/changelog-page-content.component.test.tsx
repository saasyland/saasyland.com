import { type JSX, Suspense } from "react"

import { DocsLayout } from "@fumadocs/base-ui/layouts/docs"
import { RootProvider } from "@fumadocs/base-ui/provider/tanstack"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createRootRoute, createRoute } from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"

import { stubIdleObservers } from "~/src/platform/testing/lib/idle-observers"
import { stubMatchMedia } from "~/src/platform/testing/lib/match-media"
import { createTestRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { DOCS_CONTENT_ID } from "~/src/modules/_core/constants/element-ids"

import { preloadChangelogContent } from "~/src/lib/changelog-content"

import { ChangelogPageContent } from "~/src/presentation/components/custom/changelog/changelog-page-content"

import changelogPageMessages from "~/messages/en-US/components.custom.changelog-page.json"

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
  stubIdleObservers()
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] })
  stubMatchMedia(() => false)
})

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(Element.prototype, "getAnimations")
})

const ChangelogPage = (): JSX.Element => (
  <IntlProvider locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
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
    path: "/_site/docs/project/changelog/page/$page",
  })

  return render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider
        router={createTestRouter({ path: "/_site/docs/project/changelog/page/2", routeTree: rootRoute.addChildren([pageRoute]) })}
      />
    </QueryClientProvider>,
  )
}

it("renders an older page of the changelog in the docs article with its title, its description, its days and the list of every day", async () => {
  await preloadChangelogContent(PATH)
  renderPage(PATH)

  await expect(screen.findByRole("heading", { level: 1, name: PAGE.title })).resolves.toBeInTheDocument()
  expect(screen.getByRole("article")).toHaveAttribute("id", DOCS_CONTENT_ID)
  expect(screen.getByText(PAGE.description)).toBeInTheDocument()
  expect(screen.getByText("Changes of page 2")).toBeInTheDocument()
  expect(screen.getAllByText(changelogPageMessages.allDays).length).toBeGreaterThan(0)

  const [mondayLink] = screen.getAllByRole("link", { name: "Monday, November 30" })
  const [fridayLink] = screen.getAllByRole("link", { name: "Friday, November 27" })

  expect(mondayLink).toHaveAttribute("href", "/docs/project/changelog#2026-11-30")
  expect(fridayLink).toHaveAttribute("href", "#2026-11-27")
  expect(screen.queryByRole("link", { name: "Days of page 2" })).not.toBeInTheDocument()
})

it("loads a page that its route did not preload while its section waits", async () => {
  await act(() => renderPage("en-US/3.mdx"))

  await expect(screen.findByText("Changes of page 3")).resolves.toBeInTheDocument()
})
