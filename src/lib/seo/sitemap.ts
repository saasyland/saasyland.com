import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { X_DEFAULT_HREFLANG } from "~/src/integrations/use-intl/i18n.constants"
import { localeLinks, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ROBOTS } from "~/src/modules/_core/constants/seo"

import type { PageHead } from "~/src/lib/build/page-head"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { isAllowedByRobots, parseRobotsRules } from "~/src/lib/seo/robots"

const SITEMAP_NAMESPACE = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'
const XHTML_NAMESPACE = 'xmlns:xhtml="http://www.w3.org/1999/xhtml"'

const NOINDEX = /\b(?:noindex|none)\b/iu
const W3C_DATE_LENGTH = "YYYY-MM-DD".length
const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>'

export interface SitemapPage extends Pick<PageHead, "alternates" | "canonical"> {
  readonly modified: string
}

export interface SitemapReference {
  readonly location: string
  readonly modified: string
}

export const escapeXml = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;")

export const unescapeXml = (value: string): string =>
  value.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&amp;", "&")

export const optionalLine = ({ line, value }: { readonly line: (value: string) => string; readonly value: string }): string[] =>
  value === "" ? [] : [line(value)]

export const isIndexable = (robots = ""): boolean => robots === ROBOTS.NOINDEX_NOFOLLOW || !NOINDEX.test(robots)

export const listedPages = <TPage extends Pick<PageHead, "canonical" | "robots">>({
  pages,
  robotsTxt,
}: {
  readonly pages: readonly TPage[]
  readonly robotsTxt: string
}): TPage[] => {
  const rules = parseRobotsRules(robotsTxt)

  return pages.filter(({ canonical, robots }) => isIndexable(robots) && isAllowedByRobots({ pathname: new URL(canonical).pathname, rules }))
}

const clusterOf = ({ alternates }: SitemapPage): string =>
  alternates
    .map(({ href, hreflang }) => `${hreflang} ${href}`)
    .toSorted(codeUnitOrder)
    .join("\n")

const hasTrailingSlash = (url: string): boolean => {
  const { pathname } = new URL(url)

  return pathname !== "/" && pathname.endsWith("/")
}

const missingAlternates = ({ alternates, canonical }: SitemapPage): string[] => [
  ...(alternates.some(({ href }) => href === canonical) ? [] : [`${canonical} does not name itself as an alternate`]),
  ...(alternates.some(({ hreflang }) => hreflang === X_DEFAULT_HREFLANG) ? [] : [`${canonical} names no ${X_DEFAULT_HREFLANG} alternate`]),
]

const clusterProblems = ({ listed, page }: { readonly listed: ReadonlyMap<string, SitemapPage>; readonly page: SitemapPage }): string[] => {
  const { alternates, canonical } = page
  const urls = [canonical, ...alternates.map(({ href }) => href)]

  return [
    ...urls.filter((url) => hasTrailingSlash(url)).map((url) => `${canonical} names ${url}, which ends in a slash`),
    ...missingAlternates(page),
    ...alternates.flatMap(({ href }) => {
      const alternate = listed.get(href)

      if (alternate) {
        return clusterOf(alternate) === clusterOf(page) ? [] : [`${canonical} and ${href} name different alternates`]
      }

      return [`${canonical} names ${href} as an alternate, which is not listed`]
    }),
  ]
}

const findProblems = (pages: readonly SitemapPage[]): string[] => {
  const listed = new Map(pages.map((page) => [page.canonical, page]))
  const listings = [...Map.groupBy(pages, ({ canonical }) => canonical)]

  return [
    ...listings.filter(([, same]) => same.length > 1).map(([canonical]) => `${canonical} is listed twice`),
    ...pages.flatMap((page) => clusterProblems({ listed, page })),
  ]
}

const lastmodElement = (modified: string): string => `    <lastmod>${modified.slice(0, W3C_DATE_LENGTH)}</lastmod>`

const urlEntry = ({ alternates, canonical, modified }: SitemapPage): string =>
  [
    "  <url>",
    `    <loc>${escapeXml(canonical)}</loc>`,
    lastmodElement(modified),
    ...alternates.map(
      ({ href, hreflang }) => `    <xhtml:link rel="alternate" hreflang="${escapeXml(hreflang)}" href="${escapeXml(href)}"/>`,
    ),
    "  </url>",
  ].join("\n")

export const buildSitemap = (pages: readonly SitemapPage[]): string => {
  const problems = findProblems(pages).join("\n")

  if (problems !== "") {
    throw new Error(`The sitemap would contradict itself:\n${problems}`)
  }

  return [
    XML_DECLARATION,
    `<urlset ${SITEMAP_NAMESPACE} ${XHTML_NAMESPACE}>`,
    ...pages.toSorted((first, second) => first.canonical.localeCompare(second.canonical)).map((page) => urlEntry(page)),
    "</urlset>",
    "",
  ].join("\n")
}

export const localizedSitemapPages = ({
  baseUrl,
  modified,
  pathname,
}: {
  readonly baseUrl: string
  readonly modified: Date
  readonly pathname: string
}): SitemapPage[] =>
  I18N.SUPPORTED_LOCALES.map((locale) => {
    const canonical = `${baseUrl}${localizePathname({ locale, pathname })}`
    const alternates = localeLinks({ origin: baseUrl, pathname })
      .filter((link) => link.rel === "alternate")
      .map(({ href, hrefLang }) => ({ href, hreflang: hrefLang }))

    return { alternates, canonical, modified: modified.toISOString() }
  })

export const newestModified = (pages: readonly Pick<SitemapPage, "modified">[]): string => {
  const [newest = ""] = pages
    .map(({ modified }) => modified)
    .toSorted(codeUnitOrder)
    .toReversed()

  return newest
}

const sitemapEntry = ({ location, modified }: SitemapReference): string =>
  ["  <sitemap>", `    <loc>${escapeXml(location)}</loc>`, ...optionalLine({ line: lastmodElement, value: modified }), "  </sitemap>"].join(
    "\n",
  )

export const buildSitemapIndex = (sitemaps: readonly SitemapReference[]): string =>
  [XML_DECLARATION, `<sitemapindex ${SITEMAP_NAMESPACE}>`, ...sitemaps.map((sitemap) => sitemapEntry(sitemap)), "</sitemapindex>", ""].join(
    "\n",
  )
