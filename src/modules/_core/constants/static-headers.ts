import { DOCS_MARKDOWN_EXTENSION } from "~/src/integrations/fumadocs/fumadocs.constants"

import {
  CACHE_CONTROL,
  CACHE_CONTROL_HEADER,
  CONTENT_TYPE,
  HTTPS_SECURITY_HEADERS,
  SECURITY_HEADERS,
} from "~/src/modules/_core/constants/api"
import { ROBOTS, SITEMAP_CONTENT_TYPE, SITE_ICONS, WEB_MANIFEST } from "~/src/modules/_core/constants/seo"
import { IMAGES_PATH_PREFIX, IMMUTABLE_FILE_PATH_PREFIXES } from "~/src/modules/_core/constants/static-files"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { ROUTES } from "~/src/routes"

export interface StaticHeaderRule {
  readonly headers: Readonly<Record<string, string>>
  readonly path: string
}

const ANY = "*"

const DAILY_CACHE = { [CACHE_CONTROL_HEADER]: CACHE_CONTROL.DAILY } as const

const NOINDEX = { "X-Robots-Tag": ROBOTS.NOINDEX } as const

const PLAIN_TEXT = { "Content-Type": withUtf8Charset(CONTENT_TYPE.PLAIN_TEXT) } as const

export const STATIC_HEADER_RULES: readonly StaticHeaderRule[] = [
  { headers: { ...SECURITY_HEADERS, ...HTTPS_SECURITY_HEADERS }, path: `/${ANY}` },
  ...IMMUTABLE_FILE_PATH_PREFIXES.map((prefix) => ({
    headers: { [CACHE_CONTROL_HEADER]: CACHE_CONTROL.IMMUTABLE },
    path: `${prefix}${ANY}`,
  })),
  { headers: DAILY_CACHE, path: `${IMAGES_PATH_PREFIX}${ANY}` },
  { headers: { "Content-Type": SITEMAP_CONTENT_TYPE }, path: ROUTES.SITEMAPS.PAGES },
  ...[SITE_ICONS.FAVICON.PATH, SITE_ICONS.SVG.PATH, SITE_ICONS.APPLE_TOUCH.PATH].map((path) => ({ headers: DAILY_CACHE, path })),
  { headers: { ...DAILY_CACHE, "Content-Type": WEB_MANIFEST.TYPE }, path: WEB_MANIFEST.PATH },
  ...[ROUTES.ROBOTS_TXT, ROUTES.LLMS_TXT, ROUTES.WELL_KNOWN.SECURITY_TXT].map((path) => ({ headers: PLAIN_TEXT, path })),
  { headers: { "Content-Type": withUtf8Charset(CONTENT_TYPE.MARKDOWN), ...NOINDEX }, path: `/${ANY}${DOCS_MARKDOWN_EXTENSION}` },
  { headers: { ...PLAIN_TEXT, ...NOINDEX }, path: ROUTES.LLMS_FULL_TXT },
  { headers: { ...PLAIN_TEXT, ...NOINDEX }, path: `${ROUTES.DOCS.INDEX}/${ANY}${ROUTES.LLMS_FULL_TXT}` },
]
