import { DOCUMENT_FILE_NAME, IMMUTABLE_FILE_PATH_PREFIXES, MISSING_FILE_CACHE_CONTROL } from "~/src/platform/static-files"
import { DOCUMENT_REWRITES } from "~/src/platform/worker/document-rewrites"
import { REQUEST_HANDLERS } from "~/src/platform/worker/request-handlers"
import { SCHEDULED_TASKS } from "~/src/platform/worker/scheduled-tasks"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { resolveLocale } from "~/src/integrations/use-intl/i18n.middleware"
import { extractLocaleFromPath, shouldIgnorePath } from "~/src/integrations/use-intl/i18n.paths"

import { HTTP_METHOD, HTTP_STATUS, SECURITY_HEADER, SECURITY_HEADERS } from "~/src/modules/_core/constants/api"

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
