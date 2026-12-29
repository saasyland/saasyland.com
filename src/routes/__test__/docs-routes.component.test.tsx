import { act, screen, waitFor, within } from "@testing-library/react"
import { loadDocsIndex, loadDocsPages } from "virtual:content-indexes"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { changelogPagePath } from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { HTTP } from "~/src/modules/_core/constants/http"
import { SEO } from "~/src/modules/_core/constants/seo"

import { Route as DocsRoute } from "~/src/routes/_site.docs"

import { buildTitle } from "~/src/lib/seo/seo"
import { leafMatch } from "~/src/lib/testing/lib/page"
import { present } from "~/src/lib/testing/lib/present"
import { selectTriggerNamed } from "~/src/lib/testing/lib/select-trigger-name"
import { renderPage } from "~/src/lib/testing/render/page"

import changelogMessages from "~/messages/en-US/components.custom.changelog-page.json"
import localeMessages from "~/messages/en-US/components.custom.locale-switcher.json"
import navigationMessages from "~/messages/en-US/components.custom.navigation.json"
import notFoundMessages from "~/messages/en-US/errors.not-found.json"
import contentNavigationMessages from "~/messages/en-US/navigation.content.json"
import { APP_GITHUB_OWNER, APP_GITHUB_REPO, APP_GITHUB_URL, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({
  loadDocsIndex: vi.fn<typeof loadDocsIndex>(),
  loadDocsPages: vi.fn<typeof loadDocsPages>(),
}))

const { CHANGELOG } = ROUTES.DOCS.PROJECT

const docsPage = ({ path, pathname, title }: Pick<Fumadocs["docsPage"], "path" | "pathname" | "title">): Fumadocs["docsPage"] => ({
  breadcrumbs: [{ name: title, pathname }],
  description: `${title} in short`,
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  metaDescription: undefined,
  metaTitle: undefined,
  path,
  pathname,
  section: undefined,
  title,
})

const PAGES = {
  "": docsPage({ path: "guide.mdx", pathname: ROUTES.DOCS.INDEX, title: "Introduction" }),
  "getting-started": docsPage({ path: "getting-started.mdx", pathname: ROUTES.DOCS.GETTING_STARTED, title: "Getting started" }),
  "project/changelog": docsPage({ path: "reference.mdx", pathname: CHANGELOG.INDEX, title: "Changelog" }),
}

const sidebar = () => within(present(document.querySelector<HTMLElement>("#nd-sidebar")))

const structuredData = () => document.querySelector(`script[type="${HTTP.CONTENT_TYPE.LD_JSON}"]`)

beforeEach(() => {
  vi.mocked(loadDocsPages).mockResolvedValue(PAGES)
  vi.mocked(loadDocsIndex).mockImplementation((locale) =>
    Promise.resolve({
      tree: {
        $fumadocs_loader: "page-tree",
        data: JSON.stringify({ children: [{ name: `Install ${locale}`, type: "page", url: ROUTES.DOCS.GETTING_STARTED }], name: "Docs" }),
      },
    }),
  )
})

describe("the documentation", () => {
  it.each([
    { page: PAGES[""], path: ROUTES.DOCS.INDEX },
    { page: PAGES["getting-started"], path: ROUTES.DOCS.GETTING_STARTED },
  ])("shows the page at $path and describes it to search engines", async ({ page, path }) => {
    await renderPage({ path })
    const article = within(screen.getByRole("article"))

    expect(article.getByRole("heading", { level: 1, name: page.title })).toBeVisible()
    expect(article.getByText(page.description)).toBeVisible()
    expect(article.getByText("Compiled MDX body")).toBeVisible()
    expect(document.title).toBe(buildTitle({ locale: I18N.SUPPORTED_LOCALE.EN_US, title: page.title }))
    expect(document.querySelector("meta[name=description]")).toHaveAttribute("content", page.description)
    expect(structuredData()).toHaveTextContent('"@type":"BreadcrumbList"')
  })

  it("frames every page with the site's navigation and footer, and its own sidebar and stylesheet", async () => {
    const { router } = await renderPage({ path: ROUTES.DOCS.INDEX })

    expect(screen.getAllByRole("navigation", { name: navigationMessages.ariaLabel })).toHaveLength(1)
    expect(screen.getByRole("link", { name: navigationMessages.skipToContent })).toHaveAttribute("href", `#${ELEMENT_IDS.DOCS_CONTENT}`)
    expect(screen.getByRole("contentinfo")).toBeInTheDocument()
    expect(sidebar().getByRole("link", { name: contentNavigationMessages.header.docs })).toHaveAttribute("href", ROUTES.DOCS.INDEX)
    expect(sidebar().getByRole("link", { name: `${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}` })).toHaveAttribute("href", APP_GITHUB_URL)
    expect(sidebar().getByRole("button", { name: selectTriggerNamed(localeMessages.label) })).toHaveTextContent("English")
    expect(router.state.matches.find(({ routeId }) => routeId === DocsRoute.id)?.links).toContainEqual(
      expect.objectContaining({ rel: "stylesheet" }),
    )
  })

  it("leaves Fumadocs' own theme switch and the button that collapses the sidebar out", async () => {
    await renderPage({ path: ROUTES.DOCS.INDEX })

    expect(document.querySelector("[data-theme-toggle]")).toBeNull()
    expect(sidebar().getAllByRole("button")).toHaveLength(3)
  })

  it.each([
    { href: ROUTES.DOCS.GETTING_STARTED, locale: I18N.SUPPORTED_LOCALE.EN_US },
    { href: `/pl-PL${ROUTES.DOCS.GETTING_STARTED}`, locale: I18N.SUPPORTED_LOCALE.PL_PL },
  ])("lists the pages of the $locale docs in the sidebar", async ({ href, locale }) => {
    await renderPage({ locale, path: ROUTES.DOCS.INDEX })

    expect(sidebar().getByRole("link", { name: `Install ${locale}` })).toHaveAttribute("href", href)
  })

  it.each(["/docs/missing", `${CHANGELOG.INDEX}/2026-11-31`])(
    "shows the missing page %s as the not-found page in the docs' content landmark",
    async (path) => {
      await renderPage({ path })

      expect(screen.getByRole("main")).toHaveAttribute("id", ELEMENT_IDS.DOCS_CONTENT)
      expect(within(screen.getByRole("main")).getByRole("heading", { level: 1, name: notFoundMessages.title })).toBeVisible()
      expect(screen.queryByText("Compiled MDX body")).toBeNull()
      expect(document.querySelector("meta[name=robots]")).toHaveAttribute("content", SEO.ROBOTS.NOINDEX)
    },
  )
})

describe("the documentation while it loads", () => {
  it("shows the docs-shaped skeleton in place of the layout", async () => {
    vi.mocked(loadDocsIndex).mockReturnValue(Promise.withResolvers<never>().promise)
    const { router } = await renderPage({ path: ROUTES.LICENCE })

    act(() => {
      void router.navigate({ to: ROUTES.DOCS.INDEX })
    })

    await waitFor(() => {
      expect(document.querySelector("[aria-busy=true]")).toBeInTheDocument()
    })

    expect(screen.getByRole("navigation", { name: navigationMessages.ariaLabel })).toBeVisible()
    expect(screen.queryByText("Compiled MDX body")).toBeNull()
  })

  it("keeps the docs layout and shows the page skeleton in place of the article while the next docs page loads", async () => {
    const { router } = await renderPage({ path: ROUTES.DOCS.INDEX })
    vi.mocked(loadDocsPages).mockReturnValue(Promise.withResolvers<never>().promise)

    act(() => {
      void router.navigate({ params: { _splat: "getting-started" }, to: ROUTES.DOCS.PAGE })
    })

    await waitFor(() => {
      expect(screen.getByRole("main", { busy: true })).toBeInTheDocument()
    })

    expect(sidebar().getByRole("link", { name: `Install ${I18N.SUPPORTED_LOCALE.EN_US}` })).toBeVisible()
    expect(screen.getByText("Compiled MDX body")).not.toBeVisible()
  })
})

describe("the changelog", () => {
  it("shows its first page with the list of every day beside it", async () => {
    await renderPage({ path: CHANGELOG.INDEX })
    const days = within(present(screen.getByText(changelogMessages.allDays, { selector: "#nd-toc *" }).closest("nav")))

    expect(screen.getByRole("heading", { level: 1, name: PAGES["project/changelog"].title })).toBeVisible()
    expect(days.getByRole("link", { name: "Monday, November 30" })).toHaveAttribute("href", "#2026-11-30")
    expect(days.getByRole("link", { name: "Tuesday, November 24" })).toHaveAttribute("href", `${changelogPagePath(3)}#2026-11-24`)
  })

  it("shows an older page in the docs layout, with its breadcrumb", async () => {
    await renderPage({ path: changelogPagePath(2) })

    expect(screen.getByRole("heading", { level: 1, name: "Changelog, page 2" })).toBeVisible()
    expect(screen.getByText("Changes of page 2")).toBeVisible()
    expect(sidebar().getByRole("link", { name: `Install ${I18N.SUPPORTED_LOCALE.EN_US}` })).toBeVisible()
    expect(structuredData()).toHaveTextContent('"@type":"BreadcrumbList"')
  })

  it("leaves an older page in search results, with its own address and those of the other languages", async () => {
    const pathname = changelogPagePath(3)
    const { router } = await renderPage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: pathname })
    const alternate = document.querySelector(`link[rel=alternate][hreflang="${I18N.SUPPORTED_LOCALE.DE_DE}"]`)

    expect(leafMatch(router).meta).not.toContainEqual(expect.objectContaining({ name: "robots" }))
    expect(document.querySelector("link[rel=canonical]")).toHaveAttribute("href", `${APP_URL}/pl-PL${pathname}`)
    expect(alternate).toHaveAttribute("href", `${APP_URL}/de-DE${pathname}`)
  })

  it.each([
    { day: "2026-11-30", page: 1 },
    { day: "2026-11-24", page: 3 },
  ])("sends the page $day had to that day on page $page, which holds it now", async ({ day, page }) => {
    const { router } = await renderPage({ path: `${CHANGELOG.INDEX}/${day}` })

    expect(router.state.location.pathname).toBe(changelogPagePath(page))
    expect(router.state.location.hash).toBe(day)
  })
})
