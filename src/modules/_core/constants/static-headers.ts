import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SECURITY } from "~/src/modules/_core/constants/security"
import { SEO } from "~/src/modules/_core/constants/seo"
import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { WEB_MANIFEST } from "~/src/modules/_core/constants/web-manifest"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { ROUTES } from "~/src/routes"

const HEADERS = {
  DAILY_CACHE: { [HTTP.HEADER.CACHE_CONTROL]: HTTP.CACHE_CONTROL.DAILY },
  NOINDEX: { "X-Robots-Tag": SEO.ROBOTS.NOINDEX },
  PLAIN_TEXT: { "Content-Type": withUtf8Charset(HTTP.CONTENT_TYPE.PLAIN_TEXT) },
} as const

export const STATIC_HEADERS = [
  { headers: { ...SECURITY.HEADERS, ...SECURITY.HTTPS_HEADERS }, path: "/*" },
  ...STATIC_FILES.IMMUTABLE_PATH_PREFIXES.map((prefix) => ({
    headers: { [HTTP.HEADER.CACHE_CONTROL]: HTTP.CACHE_CONTROL.IMMUTABLE },
    path: `${prefix}*`,
  })),
  { headers: HEADERS.DAILY_CACHE, path: `${STATIC_FILES.PATH_PREFIX.IMAGES}*` },
  { headers: { "Content-Type": SEO.SITEMAP_CONTENT_TYPE }, path: ROUTES.SITEMAPS.PAGES },
  ...[SITE_ICONS.FAVICON.PATH, SITE_ICONS.SVG.PATH, SITE_ICONS.APPLE_TOUCH.PATH].map((path) => ({ headers: HEADERS.DAILY_CACHE, path })),
  { headers: { ...HEADERS.DAILY_CACHE, "Content-Type": WEB_MANIFEST.TYPE }, path: WEB_MANIFEST.PATH },
  ...[ROUTES.ROBOTS_TXT, ROUTES.LLMS_TXT, ROUTES.WELL_KNOWN.SECURITY_TXT].map((path) => ({ headers: HEADERS.PLAIN_TEXT, path })),
  {
    headers: { "Content-Type": withUtf8Charset(HTTP.CONTENT_TYPE.MARKDOWN), ...HEADERS.NOINDEX },
    path: `/*${FUMADOCS.DOCS.MARKDOWN_EXTENSION}`,
  },
  { headers: { ...HEADERS.PLAIN_TEXT, ...HEADERS.NOINDEX }, path: ROUTES.LLMS_FULL_TXT },
  { headers: { ...HEADERS.PLAIN_TEXT, ...HEADERS.NOINDEX }, path: `${ROUTES.DOCS.INDEX}/*${ROUTES.LLMS_FULL_TXT}` },
] as const
