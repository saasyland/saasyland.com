import { notFound } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { CHANGELOG_DAYS } from "virtual:changelog-pages"
import { afterEach, assert, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { present } from "~/src/platform/testing/lib/present"

import { docsHead, docsStructuredData, loadChangelog, loadChangelogPage, loadDocsPage } from "~/src/integrations/fumadocs/fumadocs.docs"
import type { DocsPage, DocsPages } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { ORGANIZATION, ORGANIZATION_ID, ROBOTS, WEBSITE_ID } from "~/src/modules/_core/constants/seo"

import { CHANGELOG_DAYS_PER_PAGE, CHANGELOG_FIRST_PAGE } from "~/src/data/changelog"

import { changelogPagePath } from "~/src/lib/changelog-page"
import { buildTitle } from "~/src/lib/seo"

import notFoundMessages from "~/messages/en-US/errors.not-found.json"
import changelogMessages from "~/messages/en-US/pages.changelog.json"
import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const { loadDocsPages, preload } = vi.hoisted(() => {
  const page = {
    breadcrumbs: [],
    description: "Start your project",
    metaDescription: undefined,
    metaTitle: undefined,
    path: "getting-started.en-US.mdx",
    pathname: "/docs/getting-started",
    section: "Basics",
    title: "Getting started",
  }

  return {
    loadDocsPages: vi.fn<(locale: SupportedLocale) => Promise<DocsPages>>((locale): Promise<DocsPages> =>
      Promise.resolve({
        "": { ...page, description: "", locale, path: `index.${locale}.mdx`, pathname: "/docs", section: undefined, title: "Docs" },
        "getting-started": { ...page, locale },
        "project/changelog": {
          ...page,
          breadcrumbs: [
            { name: "Docs", pathname: "/docs" },
            { name: "Changelog", pathname: "/docs/project/changelog" },
          ],
          description: "Notable changes",
          locale,
          modified: "2026-12-01T10:00:00.000Z",
          path: `project/changelog.${locale}.mdx`,
          pathname: "/docs/project/changelog",
          section: "Project",
          title: "Changelog",
        },
      }),
    ),
    preload: vi.fn<(path: string) => Promise<void>>(() => Promise.resolve()),
  }
})

vi.mock(import("virtual:content-indexes"), () => ({ loadDocsPages }))
vi.mock(import("~/src/lib/docs-content"), () => ({ preloadDocsContent: preload }))
vi.mock(import("~/src/lib/changelog-content"), () => ({ preloadChangelogContent: preload }))

afterEach(() => {
  vi.clearAllMocks()
})

describe("documentation loader", () => {
  it("finds the requested page in the locale's docs page records and preloads its MDX content", async () => {
    await expect(loadDocsPage("getting-started")).resolves.toStrictEqual({
      breadcrumbs: [],
      description: "Start your project",
      locale: "en-US",
      metaDescription: undefined,
      metaTitle: undefined,
      path: "getting-started.en-US.mdx",
      pathname: "/docs/getting-started",
      section: "Basics",
      title: "Getting started",
    })
    expect(loadDocsPages).toHaveBeenCalledExactlyOnceWith("en-US")
    expect(preload).toHaveBeenCalledExactlyOnceWith("getting-started.en-US.mdx")
  })

  it("loads the docs home without a splat", async () => {
    await expect(loadDocsPage()).resolves.toMatchObject({ description: "", pathname: "/docs", section: undefined, title: "Docs" })
    expect(preload).toHaveBeenCalledExactlyOnceWith("index.en-US.mdx")
  })

  it.each(["missing", "constructor", "getting-started/extra"])("returns not found for %s without preloading", async (splat) => {
    await expect(loadDocsPage(splat)).rejects.toMatchObject({ isNotFound: true })
    expect(preload).not.toHaveBeenCalled()
  })

  it("answers not found without preloading for a page of the docs when its records are empty, as in the deployed Worker", async () => {
    loadDocsPages.mockResolvedValueOnce({})

    await expect(loadDocsPage("getting-started")).rejects.toMatchObject({ isNotFound: true })
    expect(preload).not.toHaveBeenCalled()
  })

  it("loads the docs page records of the page's locale", async () => {
    vi.mocked(getRequest).mockReturnValueOnce(new Request("http://127.0.0.1:3000/pl-PL/docs/getting-started"))

    await expect(loadDocsPage("getting-started")).resolves.toMatchObject({ locale: "pl-PL" })
    expect(loadDocsPages).toHaveBeenCalledExactlyOnceWith("pl-PL")
  })
})

const SECOND_PAGE = CHANGELOG_FIRST_PAGE + 1
const LAST_PAGE = 3

describe("changelog page loader", () => {
  it("titles an older page of the changelog by its number, gives it the changelog's section and trail, and preloads its days", async () => {
    const title = `Changelog, page ${String(SECOND_PAGE)}`
    const description = formattedText({
      message: changelogMessages.metadata.description,
      values: { appName: APP_NAME, page: SECOND_PAGE, pages: LAST_PAGE },
    })

    const { toc, ...page } = await loadChangelogPage(String(SECOND_PAGE))

    expect(toc).toHaveLength(CHANGELOG_DAYS[I18N.DEFAULT_LOCALE].length + 1)
    expect(page).toStrictEqual({
      breadcrumbs: [
        { name: "Docs", pathname: "/docs" },
        { name: "Changelog", pathname: "/docs/project/changelog" },
        { name: title, pathname: changelogPagePath(SECOND_PAGE) },
      ],
      description,
      locale: "en-US",
      metaDescription: description,
      metaTitle: title,
      modified: "2026-12-01T10:00:00.000Z",
      path: `en-US/${String(SECOND_PAGE)}.mdx`,
      pathname: changelogPagePath(SECOND_PAGE),
      section: "Project",
      title,
    })
    expect(preload).toHaveBeenCalledExactlyOnceWith(`en-US/${String(SECOND_PAGE)}.mdx`)
  })

  it("lists every day of the changelog by month, newest first, linking the days of this page by their anchor and every other day on the page that holds it", async () => {
    const days = CHANGELOG_DAYS[I18N.DEFAULT_LOCALE]
    const { toc } = await loadChangelogPage(String(SECOND_PAGE))

    expect(toc.slice(0, 2)).toStrictEqual([
      { depth: 2, title: "November 2026", url: `${changelogPagePath(CHANGELOG_FIRST_PAGE)}#2026-11` },
      { depth: 3, title: "Monday, November 30", url: `${changelogPagePath(CHANGELOG_FIRST_PAGE)}#2026-11-30` },
    ])
    expect(toc.find(({ url }) => url === `#${present(days[CHANGELOG_DAYS_PER_PAGE])}`)?.depth).toBe(3)

    const [lastTocEntry] = toc.toReversed()
    const [oldestDay] = days.toReversed()

    expect(lastTocEntry?.url).toBe(`${changelogPagePath(LAST_PAGE)}#${present(oldestDay)}`)
  })

  it("names the months and days in the page's locale and links the other pages in it", async () => {
    vi.mocked(getRequest).mockReturnValueOnce(new Request(`http://127.0.0.1:3000/pl-PL${changelogPagePath(SECOND_PAGE)}`))
    const { toc } = await loadChangelogPage(String(SECOND_PAGE))

    expect(toc.slice(0, 2)).toStrictEqual([
      { depth: 2, title: "Listopad 2026", url: "/pl-PL/docs/project/changelog#2026-11" },
      { depth: 3, title: "Poniedziałek, 30 listopada", url: "/pl-PL/docs/project/changelog#2026-11-30" },
    ])
  })

  it("gives the first page the same list, with its own days and their month linked by their anchor", async () => {
    const { toc, ...page } = await loadChangelog()

    expect(page).toMatchObject({ path: "project/changelog.en-US.mdx", pathname: "/docs/project/changelog", title: "Changelog" })
    expect(toc.slice(0, 2)).toStrictEqual([
      { depth: 2, title: "November 2026", url: "#2026-11" },
      { depth: 3, title: "Monday, November 30", url: "#2026-11-30" },
    ])
    expect(preload).toHaveBeenCalledExactlyOnceWith("project/changelog.en-US.mdx")
  })

  it("loads the page in the request's locale and leaves it in search results with its own canonical address and language alternates", async () => {
    vi.mocked(getRequest).mockReturnValueOnce(new Request(`http://127.0.0.1:3000/pl-PL${changelogPagePath(LAST_PAGE)}`))
    const head = await docsHead({ loaderData: await loadChangelogPage(String(LAST_PAGE)), match: { error: undefined } })

    expect(head.meta).not.toContainEqual(expect.objectContaining({ name: "robots" }))
    expect(JSON.stringify(head)).toContain(`"href":"${APP_URL}/pl-PL${changelogPagePath(LAST_PAGE)}"`)
    expect(JSON.stringify(head)).toContain('"hrefLang":"de-DE"')
    expect(preload).toHaveBeenCalledWith(`pl-PL/${String(LAST_PAGE)}.mdx`)
  })

  it("imports the changelog's days only when an older page of the changelog loads, so the docs pages that share this module go without them", async () => {
    const changelogPagesImported = vi.fn<() => void>()
    vi.resetModules()
    vi.doMock(import("virtual:changelog-pages"), (importOriginal) => {
      changelogPagesImported()

      return importOriginal()
    })
    const docs = await import("~/src/integrations/fumadocs/fumadocs.docs")

    expect(changelogPagesImported).not.toHaveBeenCalled()

    await docs.loadChangelogPage(String(SECOND_PAGE))

    expect(changelogPagesImported).toHaveBeenCalledOnce()
  })

  it.each(["1", "4", "02", "2a", "page"])("returns not found for page %s, which the changelog does not have", async (page) => {
    await expect(loadChangelogPage(page)).rejects.toMatchObject({ isNotFound: true })
    expect(preload).not.toHaveBeenCalled()
  })

  it("returns not found without preloading while the docs page records have no changelog, as in the deployed Worker", async () => {
    loadDocsPages.mockResolvedValueOnce({})

    await expect(loadChangelogPage(String(SECOND_PAGE))).rejects.toMatchObject({ isNotFound: true })
    expect(preload).not.toHaveBeenCalled()
  })
})

const nodeSchema = zod.record(zod.string(), zod.unknown())

const graphSchema = zod.object({ "@graph": zod.array(nodeSchema) })

const graphOf = (data: unknown): Record<string, unknown>[] => graphSchema.parse(data)["@graph"]

describe("documentation structured data", () => {
  const page: Pick<DocsPage, "breadcrumbs" | "description" | "locale" | "pathname" | "title"> = {
    breadcrumbs: [
      { name: "Dokumentacja", pathname: ROUTES.DOCS.INDEX },
      { name: "Testy i CI", pathname: "/docs/testing" },
      { name: "Testy jednostkowe, integracyjne i komponentów", pathname: "/docs/testing/unit-tests" },
    ],
    description: "Jak testujemy aplikację.",
    locale: "pl-PL",
    pathname: "/pl-PL/docs/testing/unit-tests",
    title: "Testy jednostkowe, integracyjne i komponentów",
  }
  const url = `${APP_URL}/pl-PL/docs/testing/unit-tests`

  it("describes a docs page as a technical article of the site, by and from the organisation, dated by its last change", () => {
    const data = docsStructuredData({ ...page, modified: "2026-12-01T10:00:00.000Z" })
    const [article] = graphOf(data)

    expect(article).toStrictEqual({
      "@id": `${url}#article`,
      "@type": "TechArticle",
      author: { "@id": ORGANIZATION_ID, "@type": "Organization", name: APP_NAME, url: APP_URL },
      dateModified: "2026-12-01T10:00:00.000Z",
      description: page.description,
      headline: page.title,
      inLanguage: "pl-PL",
      isPartOf: { "@id": WEBSITE_ID },
      mainEntityOfPage: url,
      publisher: ORGANIZATION,
      url,
    })
  })

  it("leaves the date out of a page the build has not dated", () => {
    const [article] = graphOf(docsStructuredData(page))

    expect(article).not.toHaveProperty("dateModified")
  })

  it("leads a docs page's breadcrumb from the home page through its docs trail, in its own locale", () => {
    const [, breadcrumb] = graphOf(docsStructuredData(page))

    expect(breadcrumb).toStrictEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", item: `${APP_URL}/pl-PL`, name: APP_NAME, position: 1 },
        { "@type": "ListItem", item: `${APP_URL}/pl-PL/docs`, name: "Dokumentacja", position: 2 },
        { "@type": "ListItem", item: `${APP_URL}/pl-PL/docs/testing`, name: "Testy i CI", position: 3 },
        {
          "@type": "ListItem",
          item: `${APP_URL}/pl-PL/docs/testing/unit-tests`,
          name: "Testy jednostkowe, integracyjne i komponentów",
          position: 4,
        },
      ],
    })
  })
})

describe("documentation head", () => {
  it("describes the docs index before any page data has loaded", async () => {
    const { meta } = await docsHead({ loaderData: undefined, match: { error: undefined } })

    expect(meta).toContainEqual({ title: APP_NAME })
    expect(meta).toContainEqual({ content: "", name: "description" })
    expect(meta).toContainEqual({ content: "article", property: "og:type" })
    expect(meta).toContainEqual({ content: `${APP_URL}${ROUTES.DOCS.INDEX}`, property: "og:url" })
    expect(meta).toContainEqual({ content: "en_US", property: "og:locale" })
  })

  it("names the section of a docs page beside its title", async () => {
    const { meta } = await docsHead({ loaderData: await loadDocsPage("getting-started"), match: { error: undefined } })

    expect(meta).toContainEqual({ content: "Basics", property: "article:section" })
    expect(meta).toContainEqual({ content: "Getting started", property: "og:title" })
  })

  it("points agents at the Markdown file of the page in its locale", async () => {
    const page = await loadDocsPage("getting-started")
    const [english, polish] = await Promise.all([
      docsHead({ loaderData: page, match: { error: undefined } }),
      docsHead({ loaderData: { ...page, locale: "pl-PL" }, match: { error: undefined } }),
    ])

    assert("links" in english)
    assert("links" in polish)

    expect(english.links).toContainEqual({ href: `${APP_URL}${page.pathname}.md`, rel: "alternate", type: "text/markdown" })
    expect(polish.links).toContainEqual({ href: `${APP_URL}/pl-PL${page.pathname}.md`, rel: "alternate", type: "text/markdown" })
  })

  it("gives search engines the page's metaDescription in place of the longer lead the page shows", async () => {
    const page = await loadDocsPage("getting-started")
    const { meta } = await docsHead({ loaderData: { ...page, metaDescription: "Run it in five minutes" }, match: { error: undefined } })

    expect(meta).toContainEqual({ content: "Run it in five minutes", name: "description" })
    expect(meta).toContainEqual({ content: "Run it in five minutes", property: "og:description" })
    expect(meta).not.toContainEqual({ content: page.description, name: "description" })
  })

  it("gives search engines the page's metaTitle in place of the shorter title its sidebar and heading show", async () => {
    const page = await loadDocsPage("getting-started")
    const { meta } = await docsHead({ loaderData: { ...page, metaTitle: "Getting started with the kit" }, match: { error: undefined } })

    expect(meta).toContainEqual({ title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: "Getting started with the kit" }) })
    expect(meta).toContainEqual({ content: "Getting started with the kit", property: "og:title" })
  })

  it("titles a missing docs page as not found and keeps it out of search results", async () => {
    const head = await docsHead({ loaderData: undefined, match: { error: notFound() } })

    expect(head).toStrictEqual({
      meta: [
        { title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: notFoundMessages.metadata.title }) },
        { content: notFoundMessages.metadata.description, name: "description" },
        { content: ROBOTS.NOINDEX, name: "robots" },
      ],
    })
  })
})
