import { getRequest } from "@tanstack/react-start/server"
import { CHANGELOG_DAYS } from "virtual:changelog-pages"
import { describe, expect, it, vi } from "vite-plus/test"

import { changelogPagePath } from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { docsStructuredData, loadChangelog, loadChangelogPage, loadDocsPage } from "~/src/integrations/fumadocs/fumadocs.docs"
import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { SEO } from "~/src/modules/_core/constants/seo"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { present } from "~/src/lib/testing/lib/present"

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
    section: "Basics",
    title: "Getting started",
  }

  return {
    loadDocsPages: vi.fn<(locale: I18n["locale"]) => Promise<Fumadocs["docsIndex"]["pages"]>>(
      (locale): Promise<Fumadocs["docsIndex"]["pages"]> =>
        Promise.resolve({
          "": {
            ...page,
            description: "",
            locale,
            path: `index.${locale}.mdx`,
            pathname: ROUTES.DOCS.INDEX,
            section: undefined,
            title: "Docs",
          },
          "getting-started": { ...page, locale, pathname: ROUTES.DOCS.GETTING_STARTED },
          "project/changelog": {
            ...page,
            breadcrumbs: [
              { name: "Docs", pathname: ROUTES.DOCS.INDEX },
              { name: "Changelog", pathname: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX },
            ],
            description: "Notable changes",
            locale,
            modified: "2026-12-01T10:00:00.000Z",
            path: `project/changelog.${locale}.mdx`,
            pathname: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX,
            section: "Project",
            title: "Changelog",
          },
        }),
    ),
    preload: vi.fn<(path: string) => Promise<void>>(() => Promise.resolve()),
  }
})

vi.mock(import("virtual:content-indexes"), () => ({ loadDocsPages }))
vi.mock(import("~/src/integrations/fumadocs/fumadocs.docs-content"), () => ({ preloadDocsContent: preload }))
vi.mock(import("~/src/integrations/fumadocs/fumadocs.changelog-content"), () => ({ preloadChangelogContent: preload }))

describe("documentation loader", () => {
  it("finds the requested page in the locale's docs page records and preloads its MDX content", async () => {
    await expect(loadDocsPage("getting-started")).resolves.toStrictEqual({
      breadcrumbs: [],
      description: "Start your project",
      locale: I18N.SUPPORTED_LOCALE.EN_US,

      metadata: {
        description: "Start your project",
        markdown: "/docs/getting-started.md",
        section: "Basics",
        title: "Getting started",
        type: SEO.OPEN_GRAPH_TYPE.ARTICLE,
      },

      path: "getting-started.en-US.mdx",
      pathname: ROUTES.DOCS.GETTING_STARTED,
      title: "Getting started",
    })
    expect(loadDocsPages).toHaveBeenCalledExactlyOnceWith(I18N.SUPPORTED_LOCALE.EN_US)
    expect(preload).toHaveBeenCalledExactlyOnceWith("getting-started.en-US.mdx")
  })

  it("loads the docs home without a splat", async () => {
    await expect(loadDocsPage()).resolves.toMatchObject({
      metadata: { description: "", markdown: "/docs.md", title: "Docs" },
      pathname: ROUTES.DOCS.INDEX,
    })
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

    await expect(loadDocsPage("getting-started")).resolves.toMatchObject({ locale: I18N.SUPPORTED_LOCALE.PL_PL })
    expect(loadDocsPages).toHaveBeenCalledExactlyOnceWith(I18N.SUPPORTED_LOCALE.PL_PL)
  })
})

const SECOND_PAGE = FUMADOCS.CHANGELOG.FIRST_PAGE + 1
const LAST_PAGE = 3

describe("changelog page loader", () => {
  it("titles an older page of the changelog by its number, gives it the changelog's section and trail, and preloads its days", async () => {
    const title = `Changelog, page ${SECOND_PAGE}`
    const description = formattedText({
      message: changelogMessages.metadata.description,
      values: { appName: APP_NAME, page: SECOND_PAGE, pages: LAST_PAGE },
    })

    const { toc, ...page } = await loadChangelogPage(String(SECOND_PAGE))

    expect(toc).toHaveLength(CHANGELOG_DAYS[I18N.DEFAULT_LOCALE].length + 1)
    expect(page).toStrictEqual({
      breadcrumbs: [
        { name: "Docs", pathname: ROUTES.DOCS.INDEX },
        { name: "Changelog", pathname: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX },
        { name: title, pathname: changelogPagePath(SECOND_PAGE) },
      ],
      description,
      locale: I18N.SUPPORTED_LOCALE.EN_US,

      metadata: {
        description,
        markdown: `${changelogPagePath(SECOND_PAGE)}.md`,
        section: "Project",
        title,
        type: SEO.OPEN_GRAPH_TYPE.ARTICLE,
      },

      modified: "2026-12-01T10:00:00.000Z",
      path: `en-US/${SECOND_PAGE}.mdx`,
      pathname: changelogPagePath(SECOND_PAGE),
      title,
    })
    expect(preload).toHaveBeenCalledExactlyOnceWith(`en-US/${SECOND_PAGE}.mdx`)
  })

  it("lists every day of the changelog by month, newest first, linking the days of this page by their anchor and every other day on the page that holds it", async () => {
    const days = CHANGELOG_DAYS[I18N.DEFAULT_LOCALE]
    const { toc } = await loadChangelogPage(String(SECOND_PAGE))

    expect(toc.slice(0, 2)).toStrictEqual([
      { depth: 2, title: "November 2026", url: `${changelogPagePath(FUMADOCS.CHANGELOG.FIRST_PAGE)}#2026-11` },
      { depth: 3, title: "Monday, November 30", url: `${changelogPagePath(FUMADOCS.CHANGELOG.FIRST_PAGE)}#2026-11-30` },
    ])
    expect(toc.find(({ url }) => url === `#${present(days[FUMADOCS.CHANGELOG.DAYS_PER_PAGE])}`)?.depth).toBe(3)
    expect(toc.at(-1)?.url).toBe(`${changelogPagePath(LAST_PAGE)}#${present(days.at(-1))}`)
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

    expect(page).toMatchObject({ path: "project/changelog.en-US.mdx", pathname: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX, title: "Changelog" })
    expect(toc.slice(0, 2)).toStrictEqual([
      { depth: 2, title: "November 2026", url: "#2026-11" },
      { depth: 3, title: "Monday, November 30", url: "#2026-11-30" },
    ])
    expect(preload).toHaveBeenCalledExactlyOnceWith("project/changelog.en-US.mdx")
  })

  it("loads the page in the request's locale", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000/pl-PL${changelogPagePath(LAST_PAGE)}`))
    const { metadata } = await loadChangelogPage(String(LAST_PAGE))

    expect(metadata.markdown).toBe(`/pl-PL${changelogPagePath(LAST_PAGE)}.md`)
    expect(preload).toHaveBeenCalledWith(`pl-PL/${LAST_PAGE}.mdx`)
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

const graphOf = (data: unknown): Record<string, unknown>[] => testingZodSchemas.structuredDataRecords.parse(data)["@graph"]

describe("documentation structured data", () => {
  const page: Pick<Fumadocs["docsPage"], "breadcrumbs" | "description" | "locale" | "pathname" | "title"> = {
    breadcrumbs: [
      { name: "Dokumentacja", pathname: ROUTES.DOCS.INDEX },
      { name: "Testy i CI", pathname: "/docs/testing" },
      { name: "Testy jednostkowe, integracyjne i komponentów", pathname: "/docs/testing/unit-tests" },
    ],
    description: "Jak testujemy aplikację.",
    locale: I18N.SUPPORTED_LOCALE.PL_PL,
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
      author: { "@id": SEO.NODE_ID.ORGANIZATION, "@type": "Organization", name: APP_NAME, url: APP_URL },
      dateModified: "2026-12-01T10:00:00.000Z",
      description: page.description,
      headline: page.title,
      inLanguage: I18N.SUPPORTED_LOCALE.PL_PL,
      isPartOf: { "@id": SEO.NODE_ID.WEBSITE },
      mainEntityOfPage: url,
      publisher: SEO.ORGANIZATION,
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

describe("the head of a docs page", () => {
  it("gives search engines the shorter description and the longer title of a page that has them", async () => {
    const pages = await loadDocsPages(I18N.SUPPORTED_LOCALE.EN_US)
    const page = present(pages["getting-started"])
    loadDocsPages.mockResolvedValueOnce({
      "getting-started": { ...page, metaDescription: "Run it in five minutes", metaTitle: "Getting started with the kit" },
    })
    const { metadata } = await loadDocsPage("getting-started")

    expect(metadata).toMatchObject({ description: "Run it in five minutes", title: "Getting started with the kit" })
  })
})
