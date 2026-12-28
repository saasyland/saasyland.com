import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { SEO } from "~/src/modules/_core/constants/seo"
import type { Seo } from "~/src/modules/_core/types/seo"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { buildSitemap, buildSitemapIndex, isIndexable, listedPages, localizedSitemapPages, newestModified } from "~/src/lib/seo/sitemap"
import { present } from "~/src/lib/testing/lib/present"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const MODIFIED = "2026-11-17T09:30:00.000Z"

const page = ({ path, robots }: { readonly path: string; readonly robots?: string }) => ({
  alternates: [
    { href: `${APP_URL}${path}`, hreflang: I18N.SUPPORTED_LOCALE.EN_US },
    { href: `${APP_URL}${path}`, hreflang: "x-default" },
  ],
  canonical: `${APP_URL}${path}`,
  modified: MODIFIED,
  robots,
})

const listedAddresses = (sitemap: string): (string | undefined)[] =>
  Array.from(sitemap.matchAll(/<loc>(?<address>[^<]+)<\/loc>/gu), ({ groups }) => groups?.["address"])

const withoutFrench = (entry: Seo["sitemapPage"]): Seo["sitemapPage"] => ({
  ...entry,
  alternates: entry.alternates.filter(({ hreflang }) => hreflang !== I18N.SUPPORTED_LOCALE.FR_FR),
})

describe(isIndexable, () => {
  it.each([
    [undefined, true],
    [SEO.ROBOTS.NOINDEX_NOFOLLOW, true],
    ["max-image-preview:large", true],
    [SEO.ROBOTS.NOINDEX, false],
    ["NOINDEX, follow", false],
    ["none", false],
  ])("treats a page whose robots directive is %j as indexable: %s", (robots, indexable) => {
    expect(isIndexable(robots)).toBe(indexable)
  })
})

describe(listedPages, () => {
  it("leaves out pages that ask not to be indexed and paths robots.txt disallows", () => {
    const pages = [
      page({ path: "/" }),
      page({ path: "/draft", robots: SEO.ROBOTS.NOINDEX }),
      page({ path: "/private/report" }),
      page({ path: ROUTES.DOCS.INDEX, robots: SEO.ROBOTS.NOINDEX_NOFOLLOW }),
    ]

    expect(listedPages({ pages, robotsTxt: "User-agent: *\nDisallow: /private/" }).map(({ canonical }) => canonical)).toStrictEqual([
      `${APP_URL}/`,
      `${APP_URL}/docs`,
    ])
  })
})

describe(buildSitemap, () => {
  it("lists every page once, sorted, with the day it last changed and its language alternates", () => {
    expect(buildSitemap([page({ path: ROUTES.DOCS.INDEX }), page({ path: "/" })])).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
        "  <url>",
        `    <loc>${APP_URL}/</loc>`,
        "    <lastmod>2026-11-17</lastmod>",
        `    <xhtml:link rel="alternate" hreflang="en-US" href="${APP_URL}/"/>`,
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${APP_URL}/"/>`,
        "  </url>",
        "  <url>",
        `    <loc>${APP_URL}/docs</loc>`,
        "    <lastmod>2026-11-17</lastmod>",
        `    <xhtml:link rel="alternate" hreflang="en-US" href="${APP_URL}/docs"/>`,
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${APP_URL}/docs"/>`,
        "  </url>",
        "</urlset>",
        "",
      ].join("\n"),
    )
  })

  it("dates every page by the UTC day of its own last change", () => {
    const sitemap = buildSitemap([
      { ...page({ path: "/blog/post" }), modified: "2026-11-20T23:59:59.000Z" },
      page({ path: ROUTES.DOCS.INDEX }),
    ])

    expect(sitemap).toContain(`    <loc>${APP_URL}/blog/post</loc>\n    <lastmod>2026-11-20</lastmod>`)
    expect(sitemap).toContain(`    <loc>${APP_URL}/docs</loc>\n    <lastmod>2026-11-17</lastmod>`)
    expect(sitemap.match(/<lastmod>/gu)).toHaveLength(2)
  })

  it("escapes the characters XML reserves", () => {
    expect(buildSitemap([page({ path: `/search?q="a"&b='c'<d>` })])).toContain(
      `<loc>${APP_URL}/search?q=&quot;a&quot;&amp;b=&apos;c&apos;&lt;d&gt;</loc>`,
    )
  })

  it("refuses a page listed twice or an alternate the sitemap does not list", () => {
    expect(() => buildSitemap([page({ path: "/" }), page({ path: "/" })])).toThrow(`${APP_URL}/ is listed twice`)
    expect(() =>
      buildSitemap([
        {
          ...page({ path: "/" }),
          alternates: [...page({ path: "/" }).alternates, { href: `${APP_URL}/de-DE`, hreflang: I18N.SUPPORTED_LOCALE.DE_DE }],
        },
      ]),
    ).toThrow(`${APP_URL}/ names ${APP_URL}/de-DE as an alternate, which is not listed`)
  })

  it("lists a cluster of localized pages that name each other, themselves and an x-default", () => {
    const pages = localizedSitemapPages({ baseUrl: APP_URL, modified: new Date(MODIFIED), pathname: "/docs/testing" })

    expect(listedAddresses(buildSitemap(pages))).toStrictEqual(pages.map(({ canonical }) => canonical).toSorted(codeUnitOrder))
  })

  it("refuses a page that does not name itself or an x-default among its alternates", () => {
    const other = page({ path: "/other" })

    expect(() => buildSitemap([{ ...page({ path: ROUTES.DOCS.INDEX }), alternates: other.alternates }, other])).toThrow(
      `${APP_URL}/docs does not name itself as an alternate`,
    )
    expect(() =>
      buildSitemap([
        { ...page({ path: ROUTES.DOCS.INDEX }), alternates: [{ href: `${APP_URL}/docs`, hreflang: I18N.SUPPORTED_LOCALE.EN_US }] },
      ]),
    ).toThrow(`${APP_URL}/docs names no ${I18N.X_DEFAULT_HREFLANG} alternate`)
  })

  it("refuses alternates that do not name each other back", () => {
    const pages = localizedSitemapPages({ baseUrl: APP_URL, modified: new Date(), pathname: ROUTES.DOCS.INDEX })
    const german = `${APP_URL}/de-DE/docs`
    const position = pages.findIndex(({ canonical }) => canonical === german)
    const changed = pages.with(position, withoutFrench(present(pages[position])))

    expect(() => buildSitemap(changed)).toThrow(`${APP_URL}/docs and ${german} name different alternates`)
  })

  it("refuses an address that ends in a slash, except the home page", () => {
    const homeOnly = buildSitemap([page({ path: "/" })])

    expect(listedAddresses(homeOnly)).toStrictEqual([`${APP_URL}/`])
    expect(() => buildSitemap([page({ path: "/docs/" })])).toThrow(`${APP_URL}/docs/ names ${APP_URL}/docs/, which ends in a slash`)
  })
})

describe(localizedSitemapPages, () => {
  it("lists a path in every locale with the same alternates and the time it last changed", () => {
    const modified = new Date("2026-11-20T10:00:00.000Z")
    const pages = localizedSitemapPages({ baseUrl: APP_URL, modified, pathname: "/courses/the-walkthrough" })
    const addresses = {
      ...Object.fromEntries(I18N.SUPPORTED_LOCALES.map((locale) => [locale, `${APP_URL}/${locale}/courses/the-walkthrough`])),
      [I18N.DEFAULT_LOCALE]: `${APP_URL}/courses/the-walkthrough`,
      [I18N.X_DEFAULT_HREFLANG]: `${APP_URL}/courses/the-walkthrough`,
    }
    const alternates = Object.entries(addresses).map(([hreflang, href]) => ({ href, hreflang }))

    expect(pages.map(({ canonical }) => canonical)).toStrictEqual(
      alternates.slice(0, I18N.SUPPORTED_LOCALES.length).map(({ href }) => href),
    )
    expect(pages.map((entry) => entry.modified)).toStrictEqual(pages.map(() => modified.toISOString()))
    expect(pages.map((entry) => entry.alternates)).toStrictEqual(pages.map(() => alternates))
    expect(listedAddresses(buildSitemap(pages))).toStrictEqual(pages.map(({ canonical }) => canonical).toSorted(codeUnitOrder))
  })
})

describe(newestModified, () => {
  it("names the latest change of the pages, and nothing for no pages", () => {
    expect(newestModified([{ modified: "2026-11-20T10:00:00.000Z" }, { modified: MODIFIED }])).toBe("2026-11-20T10:00:00.000Z")
    expect(newestModified([])).toBeUndefined()
  })
})

describe(buildSitemapIndex, () => {
  it("names each sitemap by its escaped address, with the day it last changed when that is known", () => {
    expect(
      buildSitemapIndex([
        { location: `${APP_URL}/sitemap-pages.xml`, modified: MODIFIED },
        { location: `${APP_URL}/a&b.xml`, modified: "" },
      ]),
    ).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        "  <sitemap>",
        `    <loc>${APP_URL}/sitemap-pages.xml</loc>`,
        "    <lastmod>2026-11-17</lastmod>",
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
