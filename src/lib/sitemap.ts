import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { X_DEFAULT_HREFLANG, localeLinks, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { ROBOTS } from "~/src/modules/_core/constants/seo"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import type { PageHead } from "~/src/lib/page-head"
import { isAllowedByRobots, parseRobotsRules } from "~/src/lib/robots"
import { codeUnitOrder } from "~/src/lib/sort-order"

const SITEMAP_NAMESPACE = "http://www.sitemaps.org/schemas/sitemap/0.9"
const XHTML_NAMESPACE = "http://www.w3.org/1999/xhtml"

const NOINDEX = /\b(?:noindex|none)\b/iu
const W3C_DATE_LENGTH = "YYYY-MM-DD".length
const NEWEST = -1
const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>'

export const SITEMAP_CONTENT_TYPE = withUtf8Charset(CONTENT_TYPE.XML)

export type SitemapPage = Pick<PageHead, "alternates" | "canonical"> & { readonly modified: string }

export interface SitemapReference {
  readonly location: string
  readonly modified?: string | undefined
}

export const escapeXml = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;")

export const isIndexable = (robots: string | undefined): boolean =>
  robots === undefined || robots === ROBOTS.NOINDEX_NOFOLLOW || !NOINDEX.test(robots)

export const listedPages = <TPage extends Pick<PageHead, "canonical" | "robots">>(pages: readonly TPage[], robotsTxt: string): TPage[] => {
  const rules = parseRobotsRules(robotsTxt)

  return pages.filter(({ canonical, robots }) => isIndexable(robots) && isAllowedByRobots(rules, new URL(canonical).pathname))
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

const clusterProblems = (page: SitemapPage, listed: ReadonlyMap<string, SitemapPage>): string[] => {
  const { alternates, canonical } = page
  const urls = [canonical, ...alternates.map(({ href }) => href)]

  return [
    ...urls.filter((url) => hasTrailingSlash(url)).map((url) => `${canonical} names ${url}, which ends in a slash`),
    ...missingAlternates(page),
    ...alternates.flatMap(({ href }) => {
      const alternate = listed.get(href)

      if (alternate === undefined) {
        return [`${canonical} names ${href} as an alternate, which is not listed`]
      }

      return clusterOf(alternate) === clusterOf(page) ? [] : [`${canonical} and ${href} name different alternates`]
    }),
  ]
}

const findProblems = (pages: readonly SitemapPage[]): string[] => {
  const listed = new Map(pages.map((page) => [page.canonical, page]))
  const duplicates = pages.filter(({ canonical }, index) => pages.findIndex((page) => page.canonical === canonical) !== index)

  return [...duplicates.map(({ canonical }) => `${canonical} is listed twice`), ...pages.flatMap((page) => clusterProblems(page, listed))]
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
  const problems = findProblems(pages)

  if (problems.length > 0) {
    throw new Error(`The sitemap would contradict itself:\n${problems.join("\n")}`)
  }

  return [
    XML_DECLARATION,
    `<urlset xmlns="${SITEMAP_NAMESPACE}" xmlns:xhtml="${XHTML_NAMESPACE}">`,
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
    const alternates = localeLinks({ origin: baseUrl, pathname }).flatMap(({ href, hrefLang }) =>
      hrefLang === undefined ? [] : [{ href, hreflang: hrefLang }],
    )

    return { alternates, canonical, modified: modified.toISOString() }
  })

export const newestModified = (pages: readonly Pick<SitemapPage, "modified">[]): string | undefined =>
  pages
    .map(({ modified }) => modified)
    .toSorted(codeUnitOrder)
    .at(NEWEST)

const sitemapEntry = ({ location, modified }: SitemapReference): string =>
  [
    "  <sitemap>",
    `    <loc>${escapeXml(location)}</loc>`,
    ...(modified === undefined ? [] : [lastmodElement(modified)]),
    "  </sitemap>",
  ].join("\n")

export const buildSitemapIndex = (sitemaps: readonly SitemapReference[]): string =>
  [
    XML_DECLARATION,
    `<sitemapindex xmlns="${SITEMAP_NAMESPACE}">`,
    ...sitemaps.map((sitemap) => sitemapEntry(sitemap)),
    "</sitemapindex>",
    "",
  ].join("\n")
