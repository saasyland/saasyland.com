import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { X_DEFAULT_HREFLANG } from "~/src/integrations/use-intl/i18n.paths"

import { ROBOTS } from "~/src/lib/seo"
import { type SitemapPage, buildSitemap, buildSitemapIndex, isIndexable, listedPages, localizedSitemapPages } from "~/src/lib/sitemap"

import { APP_URL } from "~/src/presentation/branding"

const page = (path: string, robots?: string) => ({
  alternates: [
    { href: `${APP_URL}${path}`, hreflang: "en-US" },
    { href: `${APP_URL}${path}`, hreflang: "x-default" },
  ],
  canonical: `${APP_URL}${path}`,
  robots,
})

const withoutFrench = (entry: SitemapPage): SitemapPage => ({
  ...entry,
  alternates: entry.alternates.filter(({ hreflang }) => hreflang !== "fr-FR"),
})

describe("isIndexable", () => {
  it.each([
    [undefined, true],
    [ROBOTS.NON_PRODUCTION, true],
    ["max-image-preview:large", true],
    [ROBOTS.NOINDEX, false],
    ["NOINDEX, follow", false],
    ["none", false],
  ])("treats a page whose robots directive is %j as indexable: %s", (robots, indexable) => {
    expect(isIndexable(robots)).toBe(indexable)
  })
})

describe("listedPages", () => {
  it("leaves out pages that ask not to be indexed and paths robots.txt disallows", () => {
    const pages = [page("/"), page("/draft", ROBOTS.NOINDEX), page("/private/report"), page("/docs", ROBOTS.NON_PRODUCTION)]

    expect(listedPages(pages, "User-agent: *\nDisallow: /private/").map(({ canonical }) => canonical)).toStrictEqual([
      `${APP_URL}/`,
      `${APP_URL}/docs`,
    ])
  })
})

describe("buildSitemap", () => {
  it("lists every page once, sorted, with its language alternates", () => {
    expect(buildSitemap([page("/docs"), page("/")])).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
        "  <url>",
        `    <loc>${APP_URL}/</loc>`,
        `    <xhtml:link rel="alternate" hreflang="en-US" href="${APP_URL}/"/>`,
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${APP_URL}/"/>`,
        "  </url>",
        "  <url>",
        `    <loc>${APP_URL}/docs</loc>`,
        `    <xhtml:link rel="alternate" hreflang="en-US" href="${APP_URL}/docs"/>`,
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${APP_URL}/docs"/>`,
        "  </url>",
        "</urlset>",
        "",
      ].join("\n"),
    )
  })

  it("dates a page that names its last modification and leaves the others undated", () => {
    const sitemap = buildSitemap([{ ...page("/blog/post"), modified: "2026-11-17T00:00:00.000Z" }, page("/docs")])

    expect(sitemap).toContain(
      [
        `    <loc>${APP_URL}/blog/post</loc>`,
        "    <lastmod>2026-11-17</lastmod>",
        `    <xhtml:link rel="alternate" hreflang="en-US" href="${APP_URL}/blog/post"/>`,
      ].join("\n"),
    )
    expect(sitemap.match(/<lastmod>/gu)).toHaveLength(1)
  })

  it("escapes the characters XML reserves", () => {
    expect(buildSitemap([page(`/search?q="a"&b='c'<d>`)])).toContain(
      `<loc>${APP_URL}/search?q=&quot;a&quot;&amp;b=&apos;c&apos;&lt;d&gt;</loc>`,
    )
  })

  it("refuses a page listed twice or an alternate the sitemap does not list", () => {
    expect(() => buildSitemap([page("/"), page("/")])).toThrow(`${APP_URL}/ is listed twice`)
    expect(() =>
      buildSitemap([{ ...page("/"), alternates: [...page("/").alternates, { href: `${APP_URL}/de-DE`, hreflang: "de-DE" }] }]),
    ).toThrow(`${APP_URL}/ names ${APP_URL}/de-DE as an alternate, which is not listed`)
  })

  it("lists a cluster of localized pages that name each other, themselves and an x-default", () => {
    expect(() => buildSitemap(localizedSitemapPages({ baseUrl: APP_URL, modified: new Date(), pathname: "/docs/testing" }))).not.toThrow()
  })

  it("refuses a page that does not name itself or an x-default among its alternates", () => {
    const other = page("/other")

    expect(() => buildSitemap([{ ...page("/docs"), alternates: other.alternates }, other])).toThrow(
      `${APP_URL}/docs does not name itself as an alternate`,
    )
    expect(() => buildSitemap([{ ...page("/docs"), alternates: [{ href: `${APP_URL}/docs`, hreflang: "en-US" }] }])).toThrow(
      `${APP_URL}/docs names no ${X_DEFAULT_HREFLANG} alternate`,
    )
  })

  it("refuses alternates that do not name each other back", () => {
    const pages = localizedSitemapPages({ baseUrl: APP_URL, modified: new Date(), pathname: "/docs" })
    const german = `${APP_URL}/de-DE/docs`
    const changed = pages.map((entry) => (entry.canonical === german ? withoutFrench(entry) : entry))

    expect(() => buildSitemap(changed)).toThrow(`${APP_URL}/docs and ${german} name different alternates`)
  })

  it("refuses an address that ends in a slash, except the home page", () => {
    expect(() => buildSitemap([page("/")])).not.toThrow()
    expect(() => buildSitemap([page("/docs/")])).toThrow(`${APP_URL}/docs/ names ${APP_URL}/docs/, which ends in a slash`)
  })
})

describe("localizedSitemapPages", () => {
  it("lists a path in every locale with the same alternates and the time it last changed", () => {
    const modified = new Date("2026-11-20T10:00:00.000Z")
    const pages = localizedSitemapPages({ baseUrl: APP_URL, modified, pathname: "/courses/the-walkthrough" })
    const alternates = [
      ...I18N.SUPPORTED_LOCALES.map((locale) => ({
        href: locale === I18N.DEFAULT_LOCALE ? `${APP_URL}/courses/the-walkthrough` : `${APP_URL}/${locale}/courses/the-walkthrough`,
        hreflang: locale,
      })),
      { href: `${APP_URL}/courses/the-walkthrough`, hreflang: "x-default" },
    ]

    expect(pages.map(({ canonical }) => canonical)).toStrictEqual(
      alternates.slice(0, I18N.SUPPORTED_LOCALES.length).map(({ href }) => href),
    )
    expect(pages.every((entry) => entry.modified === modified.toISOString())).toBe(true)
    expect(pages.map((entry) => entry.alternates)).toStrictEqual(pages.map(() => alternates))
    expect(() => buildSitemap(pages)).not.toThrow()
  })
})

describe("buildSitemapIndex", () => {
  it("names each sitemap by its escaped address", () => {
    expect(buildSitemapIndex([`${APP_URL}/sitemap-pages.xml`, `${APP_URL}/a&b.xml`])).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        "  <sitemap>",
        `    <loc>${APP_URL}/sitemap-pages.xml</loc>`,
        "  </sitemap>",
        "  <sitemap>",
        `    <loc>${APP_URL}/a&amp;b.xml</loc>`,
        "  </sitemap>",
        "</sitemapindex>",
        "",
      ].join("\n"),
    )
  })
})
