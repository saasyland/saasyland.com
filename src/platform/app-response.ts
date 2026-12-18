import { DOCUMENT_FILE_NAME } from "~/src/platform/static-files"
import { DOCUMENT_REWRITES } from "~/src/platform/worker/document-rewrites"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { resolveLocale } from "~/src/integrations/use-intl/i18n.middleware"
import { extractLocaleFromPath, shouldIgnorePath } from "~/src/integrations/use-intl/i18n.paths"

import { BASE_CONTENT_SECURITY_POLICY, HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { createNonce, documentPolicy } from "~/src/lib/content-security-policy"
import { withNonce } from "~/src/lib/content-security-policy.rewrite"
import { serializeCookie } from "~/src/lib/cookie"
import { isHtmlDocument, isReadRequest } from "~/src/lib/http"
import { setDocumentHeaders } from "~/src/lib/response-headers"
import { foldInSequence } from "~/src/lib/sequence"

import { ROUTES } from "~/src/routes"

interface AppResponse {
  readonly policy: string
  readonly response: Response
}

const prerenderedDocument = (request: Request): Request => {
  const url = new URL(request.url)
  url.pathname = `${url.pathname === ROUTES.HOME ? "" : url.pathname}/${DOCUMENT_FILE_NAME}`

  return new Request(url, { headers: request.headers, method: isReadRequest(request) ? request.method : HTTP_METHOD.GET })
}

const render = async ({ env, request }: { readonly env: Cloudflare.Env; readonly request: Request }): Promise<AppResponse> => {
  if (!shouldIgnorePath(new URL(request.url).pathname)) {
    const asset = await env.ASSETS.fetch(prerenderedDocument(request))
    if (isHtmlDocument(asset) && !isReadRequest(request)) {
      return { policy: BASE_CONTENT_SECURITY_POLICY, response: Response.redirect(request.url, HTTP_STATUS.SEE_OTHER) }
    }

    if (isHtmlDocument(asset)) {
      const nonce = createNonce()

      return {
        policy: documentPolicy({ frameSources: [polarCheckoutOrigin(env.POLAR_SERVER)], nonce }),
        response: withNonce({ nonce, page: asset }),
      }
    }
  }

  const { default: handler } = await import("@tanstack/react-start/server-entry")
  const nonce = createNonce()
  const response = await handler.fetch(request, { context: { nonce } })

  if (import.meta.env.DEV) {
    return { policy: BASE_CONTENT_SECURITY_POLICY, response }
  }

  return { policy: documentPolicy({ frameSources: [polarCheckoutOrigin(env.POLAR_SERVER)], nonce }), response }
}

export const appResponse = async ({ env, request }: { readonly env: Cloudflare.Env; readonly request: Request }): Promise<AppResponse> => {
  const { redirect, setCookie } = resolveLocale(request)

  if (redirect) {
    return { policy: BASE_CONTENT_SECURITY_POLICY, response: redirect }
  }

  const { policy, response } = await render({ env, request })
  const { pathname, protocol } = new URL(request.url)

  const isHtml = !shouldIgnorePath(pathname) && isHtmlDocument(response)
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
  setDocumentHeaders({ headers: page.headers, locale })

  const document = await foldInSequence({
    initial: page,
    items: DOCUMENT_REWRITES,
    step: (rewritten, rewrite) => rewrite(rewritten, { locale, request }),
  })

  return { policy, response: document }
}
