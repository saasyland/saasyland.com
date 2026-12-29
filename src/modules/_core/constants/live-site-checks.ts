import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LIVE_SITE } from "~/src/modules/_core/constants/live-site"
import { SEO } from "~/src/modules/_core/constants/seo"
import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { WEB_MANIFEST } from "~/src/modules/_core/constants/web-manifest"
import type { LiveSite } from "~/src/modules/_core/types/live-site"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { signInPost } from "~/src/lib/deploy/oauth-checks"

import { ROUTES } from "~/src/routes"

export const LIVE_SITE_CHECKS: readonly LiveSite["check"][] = [
  { contentType: withUtf8Charset(HTTP.CONTENT_TYPE.HTML), file: LIVE_SITE.ENTRY_SCRIPT, path: ROUTES.HOME },
  { contentType: HTTP.CONTENT_TYPE.PLAIN_TEXT, path: ROUTES.ROBOTS_TXT },
  { contentType: HTTP.CONTENT_TYPE.PLAIN_TEXT, path: ROUTES.WELL_KNOWN.SECURITY_TXT },
  { contentType: HTTP.CONTENT_TYPE.XML, path: ROUTES.SITEMAPS.INDEX },
  { contentType: HTTP.CONTENT_TYPE.XML, path: ROUTES.SITEMAPS.PAGES },
  { contentType: SEO.SOCIAL_IMAGE.TYPE, path: SEO.SOCIAL_IMAGE.SITE_PATH },
  { contentType: SEO.SOCIAL_IMAGE.TYPE, path: SEO.ORGANIZATION_LOGO.PATH },
  { contentType: SITE_ICONS.FAVICON.TYPE, path: SITE_ICONS.FAVICON.PATH },
  { contentType: SITE_ICONS.SVG.TYPE, path: SITE_ICONS.SVG.PATH },
  { contentType: SEO.SOCIAL_IMAGE.TYPE, path: SITE_ICONS.APPLE_TOUCH.PATH },
  { contentType: WEB_MANIFEST.TYPE, path: WEB_MANIFEST.PATH },
  { contentType: HTTP.CONTENT_TYPE.JSON, path: ROUTES.API.INDEX },
  { contentType: HTTP.CONTENT_TYPE.JSON, path: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.GET_SESSION}` },
  ...AUTH.OAUTH.PROVIDERS.map((provider) => ({
    contentType: HTTP.CONTENT_TYPE.JSON,
    path: AUTH.SOCIAL_SIGN_IN_PATH,
    post: signInPost(provider),
  })),
  { contentType: HTTP.CONTENT_TYPE.XML, path: ROUTES.BLOG.FEED },
  { contentType: withUtf8Charset(HTTP.CONTENT_TYPE.HTML), path: ROUTES.COURSES.INDEX },
  { contentType: HTTP.CONTENT_TYPE.XML, path: ROUTES.SITEMAPS.COURSES },
  ...STATIC_FILES.IMMUTABLE_PATH_PREFIXES.map((prefix) => ({
    cacheControl: HTTP.CACHE_CONTROL.NO_STORE,
    contentType: HTTP.CONTENT_TYPE.PLAIN_TEXT,
    path: `${prefix}${LIVE_SITE.MISSING_FILE_NAME}`,
    status: HTTP.STATUS.NOT_FOUND,
  })),
]
