import { IMAGES_PATH_PREFIX, IMMUTABLE_CACHE_CONTROL, IMMUTABLE_FILE_PATH_PREFIXES } from "~/src/platform/static-files"

import { DOCS_MARKDOWN_EXTENSION } from "~/src/integrations/fumadocs/fumadocs.constants"

import { CONTENT_TYPE, HTTPS_SECURITY_HEADERS, SECURITY_HEADERS } from "~/src/modules/_core/constants/api"
import { ROBOTS, SITE_ICONS, WEB_MANIFEST } from "~/src/modules/_core/constants/seo"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { SITEMAP_CONTENT_TYPE } from "~/src/lib/sitemap"

import { ROUTES } from "~/src/routes"

const ANY = "*"
const INDENT = "  "

const DAILY_CACHE = { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } as const
const PLAIN_TEXT = { "Content-Type": withUtf8Charset(CONTENT_TYPE.PLAIN_TEXT) } as const
const NOINDEX = { "X-Robots-Tag": ROBOTS.NOINDEX } as const

export interface StaticHeaderRule {
  readonly headers: Readonly<Record<string, string>>
  readonly path: string
}

export const STATIC_HEADER_RULES: readonly StaticHeaderRule[] = [
  { headers: { ...SECURITY_HEADERS, ...HTTPS_SECURITY_HEADERS }, path: `/${ANY}` },
  ...IMMUTABLE_FILE_PATH_PREFIXES.map((prefix) => ({ headers: { "Cache-Control": IMMUTABLE_CACHE_CONTROL }, path: `${prefix}${ANY}` })),
  { headers: DAILY_CACHE, path: `${IMAGES_PATH_PREFIX}${ANY}` },
  { headers: { "Content-Type": SITEMAP_CONTENT_TYPE }, path: ROUTES.SITEMAPS.PAGES },
  ...[SITE_ICONS.FAVICON.PATH, SITE_ICONS.SVG.PATH, SITE_ICONS.APPLE_TOUCH.PATH].map((path) => ({ headers: DAILY_CACHE, path })),
  { headers: { ...DAILY_CACHE, "Content-Type": WEB_MANIFEST.TYPE }, path: WEB_MANIFEST.PATH },
  ...[ROUTES.ROBOTS_TXT, ROUTES.LLMS_TXT, ROUTES.WELL_KNOWN.SECURITY_TXT].map((path) => ({ headers: PLAIN_TEXT, path })),
  { headers: { "Content-Type": withUtf8Charset(CONTENT_TYPE.MARKDOWN), ...NOINDEX }, path: `/${ANY}${DOCS_MARKDOWN_EXTENSION}` },
  { headers: { ...PLAIN_TEXT, ...NOINDEX }, path: ROUTES.LLMS_FULL_TXT },
  { headers: { ...PLAIN_TEXT, ...NOINDEX }, path: `${ROUTES.DOCS.INDEX}/${ANY}${ROUTES.LLMS_FULL_TXT}` },
]

export const staticHeadersFile = (rules: readonly StaticHeaderRule[]): string =>
  `${rules
    .map(({ headers, path }) => [path, ...Object.entries(headers).map(([name, value]) => `${INDENT}${name}: ${value}`)].join("\n"))
    .join("\n\n")}\n`
