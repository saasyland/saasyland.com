import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localeLinks, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { SEO } from "~/src/modules/_core/constants/seo"
import type { Seo } from "~/src/modules/_core/types/seo"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { isAllowedByRobots, parseRobotsRules } from "~/src/lib/seo/robots"
import { isoDate } from "~/src/lib/time/iso-date"

const SITEMAP_NAMESPACE = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'
const XHTML_NAMESPACE = 'xmlns:xhtml="http://www.w3.org/1999/xhtml"'

const NOINDEX = /\b(?:noindex|none)\b/iu
const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>'

interface SitemapReference {
  readonly location: string
  readonly modified: string | undefined
}

export const escapeXml = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;")

export const unescapeXml = (value: string): string =>
  value.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&amp;", "&")

export const optionalLine = ({ line, value }: { readonly line: (value: string) => string; readonly value: string | undefined }): string[] =>
  value ? [line(value)] : []

export const isIndexable = (robots = ""): boolean => robots === SEO.ROBOTS.NOINDEX_NOFOLLOW || !NOINDEX.test(robots)

export const listedPages = <TPage extends Pick<Seo["builtHead"], "canonical" | "robots">>({
  pages,
  robotsTxt,
}: {
  readonly pages: readonly TPage[]
  readonly robotsTxt: string
}): TPage[] => {
  const rules = parseRobotsRules(robotsTxt)

  return pages.filter(({ canonical, robots }) => isIndexable(robots) && isAllowedByRobots({ pathname: new URL(canonical).pathname, rules }))
}

const clusterOf = ({ alternates }: Seo["sitemapPage"]): string =>
  alternates
    .map(({ href, hreflang }) => `${hreflang} ${href}`)
    .toSorted(codeUnitOrder)
    .join("\n")

const hasTrailingSlash = (url: string): boolean => {
  const { pathname } = new URL(url)

  return pathname !== "/" && pathname.endsWith("/")
}

const missingAlternates = ({ alternates, canonical }: Seo["sitemapPage"]): string[] => {
  const namesItself = alternates.some(({ href }) => href === canonical)
  const namesDefault = alternates.some(({ hreflang }) => hreflang === I18N.X_DEFAULT_HREFLANG)

  return [
    ...(namesItself ? [] : [`${canonical} does not name itself as an alternate`]),
    ...(namesDefault ? [] : [`${canonical} names no ${I18N.X_DEFAULT_HREFLANG} alternate`]),
  ]
}

const clusterProblems = ({
  listed,
  page,
}: {
  readonly listed: ReadonlyMap<string, Seo["sitemapPage"]>
  readonly page: Seo["sitemapPage"]
}): string[] => {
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

const findProblems = (pages: readonly Seo["sitemapPage"][]): string[] => {
  const listed = new Map(pages.map((page) => [page.canonical, page]))
  const listings = [...Map.groupBy(pages, ({ canonical }) => canonical)]

  return [
    ...listings.filter(([, same]) => same.length > 1).map(([canonical]) => `${canonical} is listed twice`),
    ...pages.flatMap((page) => clusterProblems({ listed, page })),
  ]
}

const lastmodElement = (modified: string): string => `    <lastmod>${isoDate(modified)}</lastmod>`

const urlEntry = ({ alternates, canonical, modified }: Seo["sitemapPage"]): string =>
  [
    "  <url>",
    `    <loc>${escapeXml(canonical)}</loc>`,
    lastmodElement(modified),
    ...alternates.map(
      ({ href, hreflang }) => `    <xhtml:link rel="alternate" hreflang="${escapeXml(hreflang)}" href="${escapeXml(href)}"/>`,
    ),
    "  </url>",
  ].join("\n")

export const buildSitemap = (pages: readonly Seo["sitemapPage"][]): string => {
  const problems = findProblems(pages)
  const [problem] = problems

  if (problem) {
    throw new Error(`The sitemap would contradict itself:\n${problems.join("\n")}`)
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
}): Seo["sitemapPage"][] =>
  I18N.SUPPORTED_LOCALES.map((locale) => {
    const canonical = `${baseUrl}${localizePathname({ locale, pathname })}`
    const alternates = localeLinks({ origin: baseUrl, pathname })
      .filter((link) => link.rel === "alternate")
      .map(({ href, hrefLang }) => ({ href, hreflang: hrefLang }))

    return { alternates, canonical, modified: modified.toISOString() }
  })

export const newestModified = (pages: readonly Pick<Seo["sitemapPage"], "modified">[]): string | undefined => {
  const [newest] = pages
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
