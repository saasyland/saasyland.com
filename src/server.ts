import { waitUntil } from "cloudflare:workers"

import {
  DOCUMENT_FILE_NAME,
  IMMUTABLE_FILE_PATH_PREFIXES,
  MEDIA_PATH_PREFIX,
  MISSING_FILE_CACHE_CONTROL,
} from "~/src/platform/static-files"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { resolveLocale } from "~/src/integrations/use-intl/i18n.middleware"
import { extractLocaleFromPath, shouldIgnorePath } from "~/src/integrations/use-intl/i18n.paths"

import { HTTP_METHOD, HTTP_STATUS, SECURITY_HEADER, SECURITY_HEADERS } from "~/src/modules/_core/constants/api"
import { BUSINESS_LOGO_PATH_PREFIX } from "~/src/modules/business-profile/business-profile.logo"
import { COURSE_COVER_PATH_PREFIX } from "~/src/modules/course/course.cover"
import { LESSON_ATTACHMENT_PATH_PREFIX } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { BUNDLE_PATH_PREFIX } from "~/src/modules/license/license.constants"
import { markSession } from "~/src/modules/session/session.rewrite"

import { STAR_COUNT_REFRESH_SCHEDULE } from "~/src/data/repository-stars"

import { createNonce, documentPolicy } from "~/src/lib/content-security-policy"
import { withNonce } from "~/src/lib/content-security-policy.rewrite"
import { serializeCookie } from "~/src/lib/cookie"
import { findMovedPage, redirectToMovedPage } from "~/src/lib/moved-pages"
import { isSelfFramed, setDocumentHeaders, withSecurityHeaders, withSelfFraming } from "~/src/lib/response-headers"
import { foldInSequence } from "~/src/lib/sequence"

import { ROUTES } from "~/src/routes"

const HTML = /^text\/html(?:\s*;|$)/iu

const BASE_POLICY = SECURITY_HEADERS[SECURITY_HEADER.CONTENT_SECURITY_POLICY]

interface Rendered {
  readonly policy: string
  readonly response: Response
}

interface RequestHandler {
  readonly fetch: (request: Request) => Promise<Response>
  readonly pathPrefix: string
}

interface ScheduledTask {
  readonly run: () => Promise<void>
  readonly schedule: string
}

type DocumentRewrite = (document: Response, context: { locale: SupportedLocale; request: Request }) => Promise<Response> | Response

const REQUEST_HANDLERS: readonly RequestHandler[] = [
  {
    fetch: (request) =>
      import("~/src/modules/business-profile/business-profile.delivery").then(({ serveBusinessLogo }) => serveBusinessLogo(request)),
    pathPrefix: `${BUSINESS_LOGO_PATH_PREFIX}/`,
  },
  {
    fetch: (request) => import("~/src/modules/course/course.delivery").then(({ serveCover }) => serveCover(request)),
    pathPrefix: `${COURSE_COVER_PATH_PREFIX}/`,
  },
  {
    fetch: (request) => import("~/src/modules/course/course.delivery").then(({ serveCourseSitemap }) => serveCourseSitemap(request)),
    pathPrefix: ROUTES.SITEMAPS.COURSES,
  },
  {
    fetch: (request) => import("~/src/lib/sitemap-index").then(({ serveSitemapIndex }) => serveSitemapIndex(request)),
    pathPrefix: ROUTES.SITEMAPS.INDEX,
  },
  {
    fetch: (request) =>
      import("~/src/modules/lesson-attachment/lesson-attachment.delivery").then(({ serveAttachment }) => serveAttachment(request)),
    pathPrefix: `${LESSON_ATTACHMENT_PATH_PREFIX}/`,
  },
  {
    fetch: (request) => import("~/src/modules/video/video.delivery").then(({ serveMedia }) => serveMedia(request)),
    pathPrefix: `${MEDIA_PATH_PREFIX}/`,
  },
  {
    fetch: (request) => import("~/src/modules/license/license.delivery").then(({ serveBundle }) => serveBundle(request)),
    pathPrefix: `${BUNDLE_PATH_PREFIX}/`,
  },
]

const SCHEDULED_TASKS: readonly ScheduledTask[] = [
  {
    run: () => import("~/src/integrations/github/github.stars").then(({ refreshStarCount }) => refreshStarCount()),
    schedule: STAR_COUNT_REFRESH_SCHEDULE,
  },
]

const DOCUMENT_REWRITES: readonly DocumentRewrite[] = [
  (document, context) =>
    import("~/src/modules/license/license.rewrite").then(({ rewriteTierPrices }) => rewriteTierPrices(document, context)),
  (document, context) =>
    import("~/src/integrations/github/github.rewrite").then(({ rewriteStarCount }) => rewriteStarCount(document, context)),
  markSession,
  (document, context) => {
    const countPageView = async (): Promise<void> => {
      const { countPageView: count } = await import("~/src/lib/page-view-counter")
      count(context)
    }
    waitUntil(countPageView())

    return document
  },
]

const isDocument = (response: Response): boolean =>
  response.status === HTTP_STATUS.OK && HTML.test(response.headers.get("Content-Type") ?? "")

const isImmutableFile = (pathname: string): boolean => IMMUTABLE_FILE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))

const serveImmutableFile = async (request: Request, env: Cloudflare.Env): Promise<Response> => {
  const file = await env.ASSETS.fetch(request)
  if (file.status !== HTTP_STATUS.NOT_FOUND) {
    return file
  }

  return new Response("", { headers: { "Cache-Control": MISSING_FILE_CACHE_CONTROL }, status: HTTP_STATUS.NOT_FOUND })
}

const isRead = (request: Request): boolean => request.method === HTTP_METHOD.GET || request.method === HTTP_METHOD.HEAD

const prerenderedDocument = (request: Request): Request => {
  const url = new URL(request.url)
  url.pathname = `${url.pathname === ROUTES.HOME ? "" : url.pathname}/${DOCUMENT_FILE_NAME}`

  return new Request(url, { headers: request.headers, method: isRead(request) ? request.method : HTTP_METHOD.GET })
}

const render = async (request: Request, env: Cloudflare.Env): Promise<Rendered> => {
  if (!shouldIgnorePath(new URL(request.url).pathname)) {
    const asset = await env.ASSETS.fetch(prerenderedDocument(request))
    if (isDocument(asset) && !isRead(request)) {
      return { policy: BASE_POLICY, response: Response.redirect(request.url, HTTP_STATUS.SEE_OTHER) }
    }
    if (isDocument(asset)) {
      const nonce = createNonce()
      return { policy: documentPolicy(nonce, [polarCheckoutOrigin(env.POLAR_SERVER)]), response: withNonce(asset, nonce) }
    }
  }
  const { default: handler } = await import("@tanstack/react-start/server-entry")
  const nonce = createNonce()
  const response = await handler.fetch(request, { context: { nonce } })

  if (import.meta.env.DEV) {
    return { policy: BASE_POLICY, response }
  }

  return { policy: documentPolicy(nonce, [polarCheckoutOrigin(env.POLAR_SERVER)]), response }
}

const respond = async (request: Request, env: Cloudflare.Env): Promise<Rendered> => {
  const { redirect, setCookie } = resolveLocale(request)

  if (redirect) {
    return { policy: BASE_POLICY, response: redirect }
  }

  const { policy, response } = await render(request, env)
  const { pathname, protocol } = new URL(request.url)

  const isHtml = !shouldIgnorePath(pathname) && isDocument(response)
  if (!setCookie && !isHtml) {
    return { policy, response }
  }

  const page = new Response(response.body, response)
  if (setCookie) {
    const cookie = serializeCookie({ name: I18N.COOKIE_NAME, options: { secure: protocol === "https:" }, value: setCookie.value })
    page.headers.append("Set-Cookie", cookie)
  }

  if (!isHtml) {
    return { policy, response: page }
  }

  const locale = extractLocaleFromPath(pathname) ?? I18N.DEFAULT_LOCALE
  setDocumentHeaders(page.headers, locale)

  const document = await foldInSequence(DOCUMENT_REWRITES, page, (rewritten, rewrite) => rewrite(rewritten, { locale, request }))

  return { policy, response: document }
}

export default {
  async fetch(request: Request, env: Cloudflare.Env): Promise<Response> {
    const url = new URL(request.url)
    const { pathname, protocol } = url
    const handler = REQUEST_HANDLERS.find(({ pathPrefix }) => pathname.startsWith(pathPrefix))
    if (handler) {
      return withSecurityHeaders(await handler.fetch(request), { policy: BASE_POLICY, protocol })
    }

    if (isImmutableFile(pathname)) {
      return withSecurityHeaders(await serveImmutableFile(request, env), { policy: BASE_POLICY, protocol })
    }

    const moved = findMovedPage(pathname)
    if (moved) {
      return withSecurityHeaders(redirectToMovedPage(url, moved), { policy: BASE_POLICY, protocol })
    }

    const { policy, response } = await respond(request, env)
    if (isSelfFramed(pathname)) {
      return withSelfFraming(response, { policy, protocol })
    }
    return withSecurityHeaders(response, { policy, protocol })
  },
  async scheduled(controller: ScheduledController): Promise<void> {
    await Promise.all(SCHEDULED_TASKS.filter(({ schedule }) => schedule === controller.cron).map(({ run }) => run()))
  },
} satisfies ExportedHandler<Cloudflare.Env>
