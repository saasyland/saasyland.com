import { type ComponentProps, Suspense } from "react"

import { act, screen, within } from "@testing-library/react"
import { DocsLayout } from "fumadocs-ui/layouts/docs"
import { RootProvider } from "fumadocs-ui/provider/tanstack"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test"

import { preloadDocsContent } from "~/src/integrations/fumadocs/fumadocs.docs-content"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { renderWithRouter } from "~/src/lib/testing/render/render"

import { DocsContent } from "~/src/presentation/components/custom/docs/docs-content"

import fumadocsMessages from "~/messages/en-US/fumadocs.json"
import { APP_GITHUB_URL } from "~/src/presentation/branding"

beforeEach(() => {
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] })
  stubMatchMedia(() => false)
})

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "getAnimations")
})

const IN_SUMMARY = "summary, summary *"
const MODIFIED = "2026-12-09T10:00:00.000Z"

interface RenderedPage extends Omit<ComponentProps<typeof DocsContent>, "page"> {
  readonly path: string
}

const renderPage = ({ path, ...contents }: RenderedPage) =>
  renderWithRouter({
    ui: (
      <IntlProvider
        formats={I18N.FORMATS}
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <RootProvider theme={{ enabled: false }}>
          <DocsLayout tree={{ children: [], name: "Docs" }}>
            <Suspense>
              <DocsContent page={{ description: "Start your project", modified: MODIFIED, path, title: "Getting started" }} {...contents} />
            </Suspense>
          </DocsLayout>
        </RootProvider>
      </IntlProvider>
    ),
  })

const renderContent = async (page: RenderedPage) => {
  await preloadDocsContent(page.path)
  renderPage(page)
}

describe(DocsContent, () => {
  it("renders a documentation page with its title, description and MDX body", async () => {
    await renderContent({ path: "getting-started.mdx" })

    await expect(screen.findByRole("heading", { name: "Getting started" })).resolves.toBeInTheDocument()
    expect(screen.getByText("Start your project")).toBeInTheDocument()
    expect(screen.getByText("Compiled MDX body")).toBeInTheDocument()
    expect(screen.getByRole("article")).toHaveAttribute("id", ELEMENT_IDS.DOCS_CONTENT)
  })

  it("keeps the id that the docs layout's skip link, its first link, jumps to", async () => {
    await renderContent({ path: "getting-started.mdx" })
    const article = await screen.findByRole("article")
    const [skipLink] = screen.getAllByRole("link")

    expect(article).toHaveAttribute("id", ELEMENT_IDS.DOCS_CONTENT)
    expect(skipLink).toHaveAttribute("href", `#${ELEMENT_IDS.DOCS_CONTENT}`)
  })

  it("lists a page's headings in a closed native disclosure at its top on narrow screens, which opens without a script, and in no sticky bar", async () => {
    await renderContent({ path: "guide.mdx" })

    await expect(screen.findByRole("heading", { name: "Getting started" })).resolves.toBeInTheDocument()
    expect(document.querySelector("[data-toc-popover]")).not.toBeInTheDocument()
    expect(screen.getByRole("navigation").querySelector('a[href="#install"]')).toBeInTheDocument()

    const contents = screen.getByText(fumadocsMessages.tableOfContents, { selector: IN_SUMMARY }).closest("details")

    expect(contents).not.toHaveAttribute("open")
    expect(contents).toHaveClass(String.raw`xl:hidden`)
    expect(contents?.querySelector('a[href="#install"]')).toBeInTheDocument()
  })

  it("lists a page's headings beside the article in the table of contents the blog uses, with none current before the page is measured", async () => {
    await renderContent({ path: "guide.mdx" })
    const toc = within(await screen.findByRole("navigation", { name: fumadocsMessages.tableOfContents }))

    expect(toc.getByRole("link", { name: "Install" })).toHaveAttribute("href", "#install")
    expect(toc.getByRole("link", { name: "Install" })).toHaveClass("pl-4", "border-l")
    expect(toc.queryByRole("link", { current: "location" })).not.toBeInTheDocument()
  })

  it.each(["guide.mdx", "getting-started.mdx"])(
    "reserves the table of contents column ahead of the article on %s, so the article never moves when the table of contents arrives",
    async (path) => {
      await renderContent({ path })
      const article = await screen.findByRole("article")
      const column = document.querySelector("#nd-toc-column")

      expect(column?.compareDocumentPosition(article)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    },
  )

  it("keeps the table of contents column, and renders no table of contents, for a page without headings", async () => {
    await renderContent({ path: "getting-started.mdx" })
    await screen.findByRole("heading", { name: "Getting started" })

    expect(document.querySelector("#nd-toc-column")).toBeInTheDocument()
    expect(document.querySelector("#nd-toc")).not.toBeInTheDocument()
  })

  it("lists the table of contents a page passes in place of its own headings, under the title it passes, beside the article and at its top", async () => {
    const tocTitle = "All days"
    await renderContent({
      path: "guide.mdx",
      toc: [{ depth: 3, title: "Monday, November 30", url: "/docs/project/changelog/page/2#2026-11-30" }],
      tocTitle,
    })
    const column = within(await screen.findByRole("navigation", { name: tocTitle }))

    expect(column.getByRole("link", { name: "Monday, November 30" })).toHaveAttribute("href", "/docs/project/changelog/page/2#2026-11-30")
    expect(column.queryByRole("link", { name: "Install" })).not.toBeInTheDocument()

    const contents = screen.getByText(tocTitle, { selector: IN_SUMMARY }).closest("details")

    expect(contents).not.toHaveAttribute("open")
    expect(contents?.querySelector('a[href="/docs/project/changelog/page/2#2026-11-30"]')).toBeInTheDocument()
  })

  it("loads a page that its route did not preload while its section waits", async () => {
    await act(() => renderPage({ path: "reference.mdx" }))

    expect(screen.getByText("Compiled MDX body")).toBeInTheDocument()
  })

  it("ends the article with the date its page last changed and a link that edits its file on GitHub, ahead of the links to the next page", async () => {
    await renderContent({ path: "guide.mdx" })
    const article = await screen.findByRole("article")
    const edit = within(article).getByRole("link", { name: fumadocsMessages.page.edit })

    expect(edit).toHaveAttribute("href", `${APP_GITHUB_URL}/edit/main/content/docs/guide.mdx`)
    expect(article.querySelector(`time[datetime="${MODIFIED}"]`)).toHaveTextContent("December 9, 2026")
  })
})
