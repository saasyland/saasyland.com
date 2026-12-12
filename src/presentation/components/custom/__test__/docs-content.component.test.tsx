import { Suspense } from "react"

import { DocsLayout } from "@fumadocs/base-ui/layouts/docs"
import { RootProvider } from "@fumadocs/base-ui/provider/tanstack"
import { screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { DOCS_CONTENT_ID } from "~/src/data/navigation.constants"

import { type DocsArticleToc, docsContent } from "~/src/presentation/components/custom/docs-content"

import fumadocsMessages from "~/messages/en-US/fumadocs.json"
import { APP_GITHUB_URL } from "~/src/presentation/branding"

vi.mock("collections/browser", async () => {
  const { createClientLoader } = await import("fumadocs-mdx/runtime/browser")
  const { createElement } = await import("react")
  const page = (toc: { depth: number; title: string; url: string }[]) => ({
    default: () => createElement("p", null, "Compiled MDX body"),
    frontmatter: { description: "Start your project", title: "Getting started" },
    structuredData: { contents: [], headings: [] },
    toc,
  })
  const entries = {
    "getting-started.mdx": () => Promise.resolve(page([])),
    "guide.mdx": () => Promise.resolve(page([{ depth: 2, title: "Install", url: "#install" }])),
  }
  return {
    default: {
      docs: {
        createClientLoader: (options: Parameters<typeof createClientLoader<ReturnType<typeof page>>>[1]) =>
          createClientLoader(entries, options),
      },
    },
  }
})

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
    vi.fn(() => ({
      addEventListener: vi.fn(),
      addListener: vi.fn(),
      matches: false,
      removeEventListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(Element.prototype, "getAnimations")
})

const MODIFIED = "2026-12-09T10:00:00.000Z"

const DocsContent = ({ path, toc }: Readonly<{ path: string; toc: DocsArticleToc | undefined }>) =>
  docsContent.useContent(path, { modified: MODIFIED, path, ...toc })

const renderContent = async (path: string, toc?: DocsArticleToc) => {
  await docsContent.preload(path)
  renderWithRouter(
    <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
      <RootProvider theme={{ enabled: false }}>
        <DocsLayout tree={{ children: [], name: "Docs" }}>
          <Suspense>
            <DocsContent path={path} toc={toc} />
          </Suspense>
        </DocsLayout>
      </RootProvider>
    </IntlProvider>,
  )
}

it("renders a documentation page with its title, description and MDX body", async () => {
  await renderContent("getting-started.mdx")
  expect(await screen.findByRole("heading", { name: "Getting started" })).toBeInTheDocument()
  expect(screen.getByText("Start your project")).toBeInTheDocument()
  expect(screen.getByText("Compiled MDX body")).toBeInTheDocument()
  expect(screen.getByRole("article")).toHaveAttribute("id", DOCS_CONTENT_ID)
})

it("keeps the id that the docs layout's skip link, its first link, jumps to", async () => {
  await renderContent("getting-started.mdx")
  const article = await screen.findByRole("article")
  const [skipLink] = screen.getAllByRole("link")

  expect(article).toHaveAttribute("id", DOCS_CONTENT_ID)
  expect(skipLink).toHaveAttribute("href", `#${DOCS_CONTENT_ID}`)
})

it("lists a page's headings in a closed native disclosure at its top on narrow screens, which opens without a script, and in no sticky bar", async () => {
  await renderContent("guide.mdx")
  expect(await screen.findByRole("heading", { name: "Getting started" })).toBeInTheDocument()
  expect(document.querySelector("[data-toc-popover]")).not.toBeInTheDocument()
  expect(screen.getByRole("navigation").querySelector('a[href="#install"]')).toBeInTheDocument()
  const contents = screen.getByText("Table of Contents").closest("details")

  expect(contents).not.toHaveAttribute("open")
  expect(contents).toHaveClass(String.raw`xl:hidden`)
  expect(contents?.querySelector('a[href="#install"]')).toBeInTheDocument()
})

it("lists a page's headings beside the article in the table of contents the blog uses, with none current before the page is measured", async () => {
  await renderContent("guide.mdx")
  const toc = within(await screen.findByRole("navigation", { name: fumadocsMessages.tableOfContents }))

  expect(toc.getByRole("link", { name: "Install" })).toHaveAttribute("href", "#install")
  expect(toc.getByRole("link", { name: "Install" })).toHaveClass("pl-4", "border-l")
  expect(toc.queryByRole("link", { current: "location" })).not.toBeInTheDocument()
})

it.each(["guide.mdx", "getting-started.mdx"])(
  "reserves the table of contents column ahead of the article on %s, so the article never moves when the table of contents arrives",
  async (path) => {
    await renderContent(path)
    const article = await screen.findByRole("article")
    const column = document.querySelector("#nd-toc-column")

    expect(column?.compareDocumentPosition(article)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  },
)

it("keeps the table of contents column, and renders no table of contents, for a page without headings", async () => {
  await renderContent("getting-started.mdx")
  await screen.findByRole("heading", { name: "Getting started" })

  expect(document.querySelector("#nd-toc-column")).toBeInTheDocument()
  expect(document.querySelector("#nd-toc")).not.toBeInTheDocument()
})

it("lists the table of contents a page passes in place of its own headings, under the title it passes, beside the article and at its top", async () => {
  const toc = { toc: [{ depth: 3, title: "Monday, November 30", url: "/docs/project/changelog/page/2#2026-11-30" }], tocTitle: "All days" }
  await renderContent("guide.mdx", toc)
  const column = within(await screen.findByRole("navigation", { name: toc.tocTitle }))

  expect(column.getByRole("link", { name: "Monday, November 30" })).toHaveAttribute("href", "/docs/project/changelog/page/2#2026-11-30")
  expect(column.queryByRole("link", { name: "Install" })).not.toBeInTheDocument()
  const contents = screen
    .getAllByText(toc.tocTitle)
    .find((title) => title.closest("summary") !== null)
    ?.closest("details")

  expect(contents).not.toHaveAttribute("open")
  expect(contents?.querySelector('a[href="/docs/project/changelog/page/2#2026-11-30"]')).toBeInTheDocument()
})

it("ends the article with the date its page last changed and a link that edits its file on GitHub, ahead of the links to the next page", async () => {
  await renderContent("guide.mdx")
  const article = await screen.findByRole("article")
  const edit = within(article).getByRole("link", { name: fumadocsMessages.page.edit })

  expect(edit).toHaveAttribute("href", `${APP_GITHUB_URL}/edit/main/content/docs/guide.mdx`)
  expect(article.querySelector(`time[datetime="${MODIFIED}"]`)).toHaveTextContent("December 9, 2026")
})
