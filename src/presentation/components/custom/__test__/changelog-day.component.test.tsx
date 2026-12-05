import { Suspense } from "react"

import { DocsLayout } from "@fumadocs/base-ui/layouts/docs"
import { RootProvider } from "@fumadocs/base-ui/provider/tanstack"
import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import type { ChangelogDayPage } from "~/src/integrations/fumadocs/fumadocs.docs"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { DOCS_CONTENT_ID } from "~/src/data/navigation.constants"

import { changelogDay } from "~/src/presentation/components/custom/changelog-day"

const PATH = "en-US/2026-11-15.mdx"

const DAY: Pick<ChangelogDayPage, "changelog" | "description" | "footer" | "section" | "title"> = {
  changelog: { name: "Changelog", url: "/docs/project/changelog" },
  description: "The changes of November 15, 2026.",
  footer: {
    items: {
      next: { name: "November 16, 2026", url: "/docs/project/changelog/2026-11-16" },
      previous: { name: "November 13, 2026", url: "/docs/project/changelog/2026-11-13" },
    },
  },
  section: "Project",
  title: "Changelog: November 15, 2026",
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

const ChangelogDay = ({ day }: Readonly<{ day: typeof DAY }>) => changelogDay.useContent(PATH, day)

const renderDay = async (day: typeof DAY) => {
  await changelogDay.preload(PATH)
  renderWithRouter(
    <IntlProvider locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
      <RootProvider theme={{ enabled: false }}>
        <DocsLayout tree={{ children: [], name: "Docs" }}>
          <Suspense>
            <ChangelogDay day={day} />
          </Suspense>
        </DocsLayout>
      </RootProvider>
    </IntlProvider>,
  )
}

it("renders a day of the changelog with its date, its section and a link to the changelog, its entries and the days around it", async () => {
  await renderDay(DAY)

  expect(await screen.findByRole("heading", { level: 1, name: DAY.title })).toBeInTheDocument()
  expect(screen.getByRole("article")).toHaveAttribute("id", DOCS_CONTENT_ID)
  expect(screen.getByText("Project")).toBeInTheDocument()
  expect(screen.getByRole("link", { name: "Changelog" })).toHaveAttribute("href", "/docs/project/changelog")
  expect(screen.getByText(DAY.description)).toBeInTheDocument()
  expect(screen.getByText("Changes of 2026-11-15")).toBeInTheDocument()
  expect(screen.getByRole("link", { name: /November 13, 2026/u })).toHaveAttribute("href", "/docs/project/changelog/2026-11-13")
  expect(screen.getByRole("link", { name: /November 16, 2026/u })).toHaveAttribute("href", "/docs/project/changelog/2026-11-16")
  expect(document.querySelector("#nd-toc")).not.toBeInTheDocument()
})

it("names no section when the changelog has none", async () => {
  await renderDay({ ...DAY, section: undefined })

  expect(await screen.findByRole("heading", { level: 1, name: DAY.title })).toBeInTheDocument()
  expect(screen.queryByText("Project")).not.toBeInTheDocument()
})
