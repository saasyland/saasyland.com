import { notFound } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { docsHead, docsStructuredDataHtml, loadChangelogDay, loadDocsPage } from "~/src/integrations/fumadocs/fumadocs.docs"
import type { DocsPage } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { ORGANIZATION, ORGANIZATION_ID, ROBOTS, WEBSITE_ID, buildTitle } from "~/src/lib/seo"

import notFoundMessages from "~/messages/en-US/errors.not-found.json"
import changelogMessages from "~/messages/en-US/pages.changelog.json"
import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const { loadDocsIndex, preload } = vi.hoisted(() => {
  const page = {
    description: "Start your project",
    path: "getting-started.en-US.mdx",
    pathname: "/docs/getting-started",
    section: "Basics",
    title: "Getting started",
  }

  return {
    loadDocsIndex: vi.fn((locale: string): Promise<{ pages: Readonly<Record<string, object>>; tree: object }> =>
      Promise.resolve({
        pages: {
          "": { description: "", locale, path: `index.${locale}.mdx`, pathname: "/docs", section: undefined, title: "Docs" },
          "getting-started": { ...page, locale },
          "project/changelog": {
            breadcrumbs: [
              { name: "Docs", pathname: "/docs" },
              { name: "Changelog", pathname: "/docs/project/changelog" },
            ],
            description: "Notable changes",
            locale,
            path: `project/changelog.${locale}.mdx`,
            pathname: "/docs/project/changelog",
            section: "Project",
            title: "Changelog",
          },
        },
        tree: { $fumadocs_loader: "page-tree", data: { children: [], name: "Docs" } },
      }),
    ),
    preload: vi.fn<(path: string) => Promise<void>>(() => Promise.resolve()),
  }
})

vi.mock("virtual:content-indexes", () => ({ loadDocsIndex }))
vi.mock("~/src/presentation/components/custom/docs-content", () => ({ docsContent: { preload } }))
vi.mock("~/src/presentation/components/custom/changelog-day", () => ({ changelogDay: { preload } }))

afterEach(() => {
  vi.clearAllMocks()
})

describe("documentation loader", () => {
  it("finds the requested page in the locale's docs index and preloads its MDX content", async () => {
    await expect(loadDocsPage("getting-started")).resolves.toStrictEqual({
      description: "Start your project",
      locale: "en-US",
      path: "getting-started.en-US.mdx",
      pathname: "/docs/getting-started",
      section: "Basics",
      title: "Getting started",
    })
    expect(loadDocsIndex).toHaveBeenCalledExactlyOnceWith("en-US")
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

  it("loads the docs index of the page's locale", async () => {
    vi.mocked(getRequest).mockReturnValueOnce(new Request("http://127.0.0.1:3000/pl-PL/docs/getting-started"))
    await expect(loadDocsPage("getting-started")).resolves.toMatchObject({ locale: "pl-PL" })
    expect(loadDocsIndex).toHaveBeenCalledExactlyOnceWith("pl-PL")
  })
})

describe("changelog day loader", () => {
  it("titles a day of the changelog by its date, links the changelog and the days before and after it, and preloads its entries", async () => {
    const day = await loadChangelogDay("2026-11-15")

    expect(day).toStrictEqual({
      breadcrumbs: [
        { name: "Docs", pathname: "/docs" },
        { name: "Changelog", pathname: "/docs/project/changelog" },
        { name: "November 15, 2026", pathname: "/docs/project/changelog/2026-11-15" },
      ],
      changelog: { name: "Changelog", url: "/docs/project/changelog" },
      description: changelogMessages.metadata.description.replace("{appName}", APP_NAME).replace("{date}", "November 15, 2026"),
      footer: {
        items: {
          next: { name: "November 16, 2026", url: "/docs/project/changelog/2026-11-16" },
          previous: { name: "November 13, 2026", url: "/docs/project/changelog/2026-11-13" },
        },
      },
      locale: "en-US",
      metaDescription: day.description,
      metaTitle: "Changelog: November 15, 2026",
      path: "en-US/2026-11-15.mdx",
      pathname: "/docs/project/changelog/2026-11-15",
      robots: ROBOTS.NOINDEX_FOLLOW,
      section: "Project",
      title: "Changelog: November 15, 2026",
    })
    expect(preload).toHaveBeenCalledExactlyOnceWith("en-US/2026-11-15.mdx")
  })

  it("links only the day after the oldest and only the day before the newest, in the page's locale", async () => {
    await expect(loadChangelogDay("2026-11-13")).resolves.toMatchObject({
      footer: { items: { next: { name: "November 15, 2026" } } },
    })
    vi.mocked(getRequest).mockReturnValueOnce(new Request("http://127.0.0.1:3000/pl-PL/docs/project/changelog/2026-11-16"))
    const newest = await loadChangelogDay("2026-11-16")

    expect(newest.footer).toStrictEqual({
      items: { previous: { name: "15 listopada 2026", url: "/pl-PL/docs/project/changelog/2026-11-15" } },
    })
    expect(newest.changelog).toStrictEqual({ name: "Changelog", url: "/pl-PL/docs/project/changelog" })
  })

  it("keeps a day of the changelog out of search results and the sitemap while crawlers follow its links", async () => {
    const head = await docsHead({ loaderData: await loadChangelogDay("2026-11-15"), match: { error: undefined } })

    expect(head.meta).toContainEqual({ content: ROBOTS.NOINDEX_FOLLOW, name: "robots" })
    expect(JSON.stringify(head)).toContain('"hrefLang":"pl-PL"')
  })

  it("imports the changelog's days only when a day of the changelog loads, so the docs pages that share this module go without them", async () => {
    const changelogDaysImported = vi.fn()
    vi.resetModules()
    vi.doMock(import("virtual:changelog-days"), (importOriginal) => {
      changelogDaysImported()

      return importOriginal()
    })
    const docs = await import("~/src/integrations/fumadocs/fumadocs.docs")

    expect(changelogDaysImported).not.toHaveBeenCalled()
    await docs.loadChangelogDay("2026-11-15")
    expect(changelogDaysImported).toHaveBeenCalledOnce()
  })

  it("returns not found for a day without changes, and for every day while the docs have no changelog", async () => {
    await expect(loadChangelogDay("2026-11-14")).rejects.toMatchObject({ isNotFound: true })
    loadDocsIndex.mockResolvedValueOnce({ pages: {}, tree: { $fumadocs_loader: "page-tree", data: { children: [], name: "Docs" } } })
    await expect(loadChangelogDay("2026-11-15")).rejects.toMatchObject({ isNotFound: true })
    expect(preload).not.toHaveBeenCalled()
  })
})

const nodeSchema = zod.record(zod.string(), zod.unknown())

const graphSchema = zod.object({ "@graph": zod.array(nodeSchema) })

const graphOf = (html: string): Record<string, unknown>[] => graphSchema.parse(JSON.parse(html))["@graph"]

describe("documentation structured data", () => {
  const page: Pick<DocsPage, "breadcrumbs" | "description" | "locale" | "pathname" | "title"> = {
    breadcrumbs: [
      { name: "Dokumentacja", pathname: ROUTES.DOCS.INDEX },
      { name: "Narzędzia", pathname: "/docs/tooling" },
      { name: "Testy", pathname: "/docs/tooling/testing" },
    ],
    description: "Jak testujemy aplikację.",
    locale: "pl-PL",
    pathname: "/pl-PL/docs/tooling/testing",
    title: "Testy",
  }
  const url = `${APP_URL}/pl-PL/docs/tooling/testing`

  it("describes a docs page as a technical article of the site, by and from the organisation, dated by its last change", () => {
    const { __html: html } = docsStructuredDataHtml({ ...page, modified: "2026-12-01T10:00:00.000Z" })

    expect(graphOf(html)[0]).toStrictEqual({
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
    const { __html: html } = docsStructuredDataHtml(page)

    expect(graphOf(html)[0]).not.toHaveProperty("dateModified")
  })

  it("leads a docs page's breadcrumb from the home page through its docs trail, in its own locale", () => {
    const { __html: html } = docsStructuredDataHtml(page)

    expect(graphOf(html)[1]).toStrictEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", item: `${APP_URL}/pl-PL`, name: APP_NAME, position: 1 },
        { "@type": "ListItem", item: `${APP_URL}/pl-PL/docs`, name: "Dokumentacja", position: 2 },
        { "@type": "ListItem", item: `${APP_URL}/pl-PL/docs/tooling`, name: "Narzędzia", position: 3 },
        { "@type": "ListItem", item: `${APP_URL}/pl-PL/docs/tooling/testing`, name: "Testy", position: 4 },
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
