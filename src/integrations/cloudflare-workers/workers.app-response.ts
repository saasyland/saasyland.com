import { env } from "cloudflare:workers"

import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server"

import { createNonce, documentPolicy } from "~/src/integrations/cloudflare-workers/workers.content-security-policy"
import { withNonce } from "~/src/integrations/cloudflare-workers/workers.content-security-policy.rewrite"
import { finishDocument } from "~/src/integrations/cloudflare-workers/workers.document-rewrites"
import { failedResponse } from "~/src/integrations/cloudflare-workers/workers.failed-response"
import { isMovedPage, pageOfPath, redirectToSuccessor } from "~/src/integrations/cloudflare-workers/workers.moved-pages"
import { shouldPrerender } from "~/src/integrations/cloudflare-workers/workers.prerender"
import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { resolveLocale } from "~/src/integrations/use-intl/i18n.middleware"
import { isPagePath, localeOfPath } from "~/src/integrations/use-intl/i18n.paths"

import {
  CACHE_CONTROL,
  CACHE_CONTROL_HEADER,
  CONTENT_TYPE,
  HTTP_METHOD,
  HTTP_STATUS,
  SECURITY_HEADER,
} from "~/src/modules/_core/constants/api"
import { DOCUMENT_FILE_NAME, IMMUTABLE_FILE_PATH_PREFIXES } from "~/src/modules/_core/constants/static-files"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { attemptAsync } from "~/src/lib/errors/result"
import { serializeCookie } from "~/src/lib/http/cookie"
import { emptyResponse, isHtmlDocument, isReadRequest } from "~/src/lib/http/http"

import { ROUTES } from "~/src/routes"

const startHandler = createStartHandler(defaultStreamHandler)

const serveImmutableFile = async (request: Request): Promise<Response> => {
  const file = await env.ASSETS.fetch(request)
  if (file.status === HTTP_STATUS.NOT_FOUND) {
    return emptyResponse({
      headers: { [CACHE_CONTROL_HEADER]: CACHE_CONTROL.NO_STORE, "Content-Type": withUtf8Charset(CONTENT_TYPE.PLAIN_TEXT) },
      status: HTTP_STATUS.NOT_FOUND,
    })
  }

  const response = new Response(file.body, file)
  response.headers.delete(SECURITY_HEADER.CONTENT_SECURITY_POLICY)

  return response
}

const findPrerenderedPage = (request: Request): Promise<Response> => {
  const url = new URL(request.url)

  if (isPagePath(url.pathname) && shouldPrerender({ path: url.pathname })) {
    const method = isReadRequest(request) ? request.method : HTTP_METHOD.GET
    url.pathname = `${url.pathname === ROUTES.HOME ? "" : url.pathname}/${DOCUMENT_FILE_NAME}`

    return env.ASSETS.fetch(new Request(url, { headers: request.headers, method }))
  }

  return Promise.resolve(emptyResponse({ status: HTTP_STATUS.NOT_FOUND }))
}

const render = async (request: Request): Promise<Response> => {
  const page = await findPrerenderedPage(request)
  if (isHtmlDocument(page) && !isReadRequest(request)) {
    return emptyResponse({ headers: { Location: request.url }, status: HTTP_STATUS.SEE_OTHER })
  }

  const nonce = createNonce()
  const rendered = isHtmlDocument(page) ? withNonce({ nonce, page }) : await startHandler(request, { context: { nonce } })
  const response = new Response(rendered.body, rendered)
  if (import.meta.env.DEV) {
    return response
  }

  const policy = documentPolicy({ frameSources: [polarCheckoutOrigin(env.POLAR_SERVER)], nonce })
  response.headers.set(SECURITY_HEADER.CONTENT_SECURITY_POLICY, policy)

  return response
}

const serveRequest = async (request: Request): Promise<Response> => {
  const url = new URL(request.url)

  if (IMMUTABLE_FILE_PATH_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return serveImmutableFile(request)
  }

  const page = pageOfPath(url.pathname)
  if (isMovedPage(page)) {
    return redirectToSuccessor({ page, url })
  }

  const { redirect, setCookie } = resolveLocale(request)
  if (redirect) {
    return redirect
  }

  const response = await render(request)
  if (setCookie) {
    response.headers.append("Set-Cookie", serializeCookie({ ...setCookie, options: { secure: url.protocol === "https:" } }))
  }

  if (isPagePath(url.pathname) && isHtmlDocument(response)) {
    return finishDocument({ locale: localeOfPath(url.pathname), page: response, request })
  }

  return response
}

export const appResponse = async (request: Request): Promise<Response> => {
  const served = await attemptAsync(() => serveRequest(request))

  return served.ok ? served.value : failedResponse({ error: served.error, request })
}
