import { Suspense } from "react"

import { DocsLayout } from "@fumadocs/base-ui/layouts/docs"
import { RootProvider } from "@fumadocs/base-ui/provider/tanstack"
import { act, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { DOCS_CONTENT_ID } from "~/src/presentation/theme/layout"

import { changelogPage } from "~/src/presentation/components/custom/changelog/changelog-page-content"

const PATH = "en-US/2.mdx"
const PAGE = {
  description: "Page 2 of 3 of the changelog.",
  title: "Changelog, page 2",
  toc: [
    { depth: 2, title: "November 2026", url: "/docs/project/changelog#2026-11" },
    { depth: 3, title: "Monday, November 30", url: "/docs/project/changelog#2026-11-30" },
    { depth: 3, title: "Friday, November 27", url: "#2026-11-27" },
  ],
  tocTitle: "All days",
}

class Observer {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", Observer)
  vi.stubGlobal("ResizeObserver", Observer)
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] })
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ addEventListener: vi.fn(), matches: false, removeEventListener: vi.fn() })),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(Element.prototype, "getAnimations")
})

const ChangelogPage = ({ path }: Readonly<{ path: string }>) => changelogPage.useContent({ ...PAGE, path })

const renderPage = (path: string) =>
  renderWithRouter({
    ui: (
      <IntlProvider locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
        <RootProvider theme={{ enabled: false }}>
          <DocsLayout tree={{ children: [], name: "Docs" }}>
            <Suspense>
              <ChangelogPage path={path} />
            </Suspense>
          </DocsLayout>
        </RootProvider>
      </IntlProvider>
    ),
  })

it("renders an older page of the changelog in the docs article with its title, its description, its days and the list of every day", async () => {
  await changelogPage.preload(PATH)
  renderPage(PATH)

  expect(await screen.findByRole("heading", { level: 1, name: PAGE.title })).toBeInTheDocument()
  expect(screen.getByRole("article")).toHaveAttribute("id", DOCS_CONTENT_ID)
  expect(screen.getByText(PAGE.description)).toBeInTheDocument()
  expect(screen.getByText("Changes of page 2")).toBeInTheDocument()
  expect(screen.getAllByText(PAGE.tocTitle).length).toBeGreaterThan(0)
  expect(screen.getAllByRole("link", { name: "Monday, November 30" }).at(0)).toHaveAttribute("href", "/docs/project/changelog#2026-11-30")
  expect(screen.getAllByRole("link", { name: "Friday, November 27" }).at(0)).toHaveAttribute("href", "#2026-11-27")
  expect(screen.queryByRole("link", { name: "Days of page 2" })).not.toBeInTheDocument()
})

it("loads a page that its route did not preload while its section waits", async () => {
  await act(() => renderPage("en-US/3.mdx"))

  expect(screen.getByText("Changes of page 3")).toBeInTheDocument()
})

it("refuses a page the changelog does not have", async () => {
  await expect(changelogPage.preload("en-US/99.mdx")).rejects.toThrow("No changelog page at en-US/99.mdx")
})
