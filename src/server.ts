import { waitUntil } from "cloudflare:workers"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.hosts"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { resolveLocale } from "~/src/integrations/use-intl/i18n.middleware"
import { deLocalizePathname, extractLocaleFromPath, shouldIgnorePath } from "~/src/integrations/use-intl/i18n.paths"

import {
  CONTENT_SECURITY_POLICY,
  HTTPS_SECURITY_HEADERS,
  HTTP_METHOD,
  HTTP_STATUS,
  SECURITY_HEADER,
  SECURITY_HEADERS,
  SELF_FRAMING,
} from "~/src/modules/_core/constants/api"
import { BUSINESS_LOGO_PATH_PREFIX } from "~/src/modules/business-profile/business-profile.logo"
import { COURSE_COVER_PATH_PREFIX } from "~/src/modules/course/course.cover"
import { LESSON_ATTACHMENT_PATH_PREFIX } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { BUNDLE_PATH_PREFIX } from "~/src/modules/license/license.constants"
import { markSession } from "~/src/modules/session/session.rewrite"

import { DOCUMENT_FILE_NAME, IMMUTABLE_FILE_PATH_PREFIXES, MISSING_FILE_CACHE_CONTROL } from "~/src/data/static-files"

import { createNonce, documentPolicy, withNonce } from "~/src/lib/content-security-policy"
import { serializeCookie } from "~/src/lib/cookie"
import { MEDIA_PATH_PREFIX } from "~/src/lib/media-response"
import { findMovedPage, redirectToMovedPage } from "~/src/lib/moved-pages"

import { fontPreloads } from "~/src/presentation/document-assets"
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

type DocumentRewrite = (document: Response, context: { locale: SupportedLocale; request: Request }) => Promise<Response> | Response

const REQUEST_HANDLERS: readonly RequestHandler[] = [
  {
    fetch: async (request) => {
      const { serveBusinessLogo } = await import("~/src/modules/business-profile/business-profile.delivery")

      return serveBusinessLogo(request)
    },
    pathPrefix: `${BUSINESS_LOGO_PATH_PREFIX}/`,
  },
  {
    fetch: async (request) => {
      const { serveCover } = await import("~/src/modules/course/course.delivery")

      return serveCover(request)
    },
    pathPrefix: `${COURSE_COVER_PATH_PREFIX}/`,
  },
  {
    fetch: async (request) => {
      const { serveCourseSitemap } = await import("~/src/modules/course/course.delivery")

      return serveCourseSitemap(request)
    },
    pathPrefix: ROUTES.SITEMAPS.COURSES,
  },
  {
    fetch: async (request) => {
      const { serveSitemapIndex } = await import("~/src/lib/sitemap-index")

      return serveSitemapIndex(request)
    },
    pathPrefix: ROUTES.SITEMAPS.INDEX,
  },
  {
    fetch: async (request) => {
      const { serveAttachment } = await import("~/src/modules/lesson-attachment/lesson-attachment.delivery")

      return serveAttachment(request)
    },
    pathPrefix: `${LESSON_ATTACHMENT_PATH_PREFIX}/`,
  },
  {
    fetch: async (request) => {
      const { serveMedia } = await import("~/src/modules/video/video.delivery")

      return serveMedia(request)
    },
    pathPrefix: `${MEDIA_PATH_PREFIX}/`,
  },
  {
    fetch: async (request) => {
      const { serveBundle } = await import("~/src/modules/license/license.delivery")

      return serveBundle(request)
    },
    pathPrefix: `${BUNDLE_PATH_PREFIX}/`,
  },
]

const DOCUMENT_REWRITES: readonly DocumentRewrite[] = [
  async (document, context) => {
    const { rewriteTierPrices } = await import("~/src/modules/license/license.rewrite")

    return rewriteTierPrices(document, context)
  },
  async (document, context) => {
    const { rewriteStarCount } = await import("~/src/lib/github.rewrite")

    return rewriteStarCount(document, context)
  },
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

const DOCUMENT_CACHE_CONTROL = "private, no-cache"

const STALE_DOCUMENT_HEADERS = ["Content-Length", "ETag", "Last-Modified"]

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

const prerenderedDocument = (request: Request): Request => {
  const url = new URL(request.url)
  url.pathname = `${url.pathname === ROUTES.HOME ? "" : url.pathname}/${DOCUMENT_FILE_NAME}`

  return new Request(url, request)
}

const render = async (request: Request, env: Cloudflare.Env): Promise<Rendered> => {
  if ((request.method === HTTP_METHOD.GET || request.method === HTTP_METHOD.HEAD) && !shouldIgnorePath(new URL(request.url).pathname)) {
    const asset = await env.ASSETS.fetch(prerenderedDocument(request))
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

const withSecurityHeaders = (response: Response, { policy, protocol }: { policy: string; protocol: string }): Response => {
  const secured = new Response(response.body, response)
  const headers = protocol === "https:" ? { ...SECURITY_HEADERS, ...HTTPS_SECURITY_HEADERS } : SECURITY_HEADERS

  for (const [name, value] of Object.entries({ ...headers, [SECURITY_HEADER.CONTENT_SECURITY_POLICY]: policy })) {
    secured.headers.set(name, value)
  }

  return secured
}

const setDocumentHeaders = (headers: Headers, locale: SupportedLocale): void => {
  const fonts = fontPreloads(locale).map(
    (font) => `<${font.href}>; rel=preload; as=font; type="${font.type}"; crossorigin=${font.crossOrigin}`,
  )

  headers.append("Link", fonts.join(", "))
  headers.set("Cache-Control", DOCUMENT_CACHE_CONTROL)
  headers.append("Vary", "Cookie")
  for (const name of STALE_DOCUMENT_HEADERS) {
    headers.delete(name)
  }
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

  const document = await DOCUMENT_REWRITES.reduce<Promise<Response>>(
    async (rewritten, rewrite) => rewrite(await rewritten, { locale, request }),
    Promise.resolve(page),
  )

  return { policy, response: document }
}

const SELF_FRAMED_ROUTES: readonly string[] = [ROUTES.PREVIEW.BASE]

const isSelfFramed = (pathname: string): boolean => {
  const route = deLocalizePathname(pathname)

  return SELF_FRAMED_ROUTES.some((prefix) => route === prefix || route.startsWith(`${prefix}/`))
}

const withSelfFraming = (response: Response, { policy, protocol }: { policy: string; protocol: string }): Response => {
  const framed = withSecurityHeaders(response, {
    policy: policy.replace(CONTENT_SECURITY_POLICY.FRAME_ANCESTORS, SELF_FRAMING.FRAME_ANCESTORS),
    protocol,
  })
  framed.headers.set(SECURITY_HEADER.FRAME_OPTIONS, SELF_FRAMING.FRAME_OPTIONS)

  return framed
}

export default {
  async fetch(request: Request, env: Cloudflare.Env): Promise<Response> {
    const url = new URL(request.url)
    const { pathname, protocol } = url
    const handler = REQUEST_HANDLERS.find(({ pathPrefix }) => pathname.startsWith(pathPrefix))
    if (handler !== undefined) {
      return withSecurityHeaders(await handler.fetch(request), { policy: BASE_POLICY, protocol })
    }

    if (isImmutableFile(pathname)) {
      return withSecurityHeaders(await serveImmutableFile(request, env), { policy: BASE_POLICY, protocol })
    }

    const moved = findMovedPage(pathname)
    if (moved !== undefined) {
      return withSecurityHeaders(redirectToMovedPage(url, moved), { policy: BASE_POLICY, protocol })
    }

    const { policy, response } = await respond(request, env)
    if (isSelfFramed(pathname)) {
      return withSelfFraming(response, { policy, protocol })
    }
    return withSecurityHeaders(response, { policy, protocol })
  },
} satisfies ExportedHandler<Cloudflare.Env>
