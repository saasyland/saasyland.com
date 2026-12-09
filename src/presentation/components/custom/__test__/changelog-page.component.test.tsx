import { Suspense } from "react"

import { DocsLayout } from "@fumadocs/base-ui/layouts/docs"
import { RootProvider } from "@fumadocs/base-ui/provider/tanstack"
import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { DOCS_CONTENT_ID } from "~/src/data/navigation.constants"

import { changelogPage } from "~/src/presentation/components/custom/changelog-page"

const PATH = "en-US/2.mdx"
const PAGE = { description: "Page 2 of 3 of the changelog.", title: "Changelog, page 2" }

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

const ChangelogPage = () => changelogPage.useContent(PATH, PAGE)

it("renders an older page of the changelog in the docs article with its title, its description, its days and their table of contents", async () => {
  await changelogPage.preload(PATH)
  renderWithRouter(
    <IntlProvider locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
      <RootProvider theme={{ enabled: false }}>
        <DocsLayout tree={{ children: [], name: "Docs" }}>
          <Suspense>
            <ChangelogPage />
          </Suspense>
        </DocsLayout>
      </RootProvider>
    </IntlProvider>,
  )

  expect(await screen.findByRole("heading", { level: 1, name: PAGE.title })).toBeInTheDocument()
  expect(screen.getByRole("article")).toHaveAttribute("id", DOCS_CONTENT_ID)
  expect(screen.getByText(PAGE.description)).toBeInTheDocument()
  expect(screen.getByText("Changes of page 2")).toBeInTheDocument()
  expect(screen.getAllByRole("link", { name: "Days of page 2" }).at(0)).toHaveAttribute("href", "#page-2")
})
