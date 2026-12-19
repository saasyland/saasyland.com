import type { DocumentRewrite } from "~/src/platform/worker/document-rewrites"

import { CACHE_CONTROL, CACHE_CONTROL_HEADER } from "~/src/modules/_core/constants/api"
import { SESSION_ATTRIBUTE, SESSION_COOKIE_NAMES } from "~/src/modules/session/session.constants"

import { readCookie } from "~/src/lib/cookie"

export const carriesSessionCookie = (request: Request): boolean =>
  SESSION_COOKIE_NAMES.some((name) => Boolean(readCookie({ header: request.headers.get("Cookie"), name })))

export const markSession = (({ page, request }: { readonly page: Response; readonly request: Request }): Response => {
  if (!carriesSessionCookie(request)) {
    return page
  }

  const marked = new HTMLRewriter()
    .on("html", {
      element: (html) => {
        html.setAttribute(SESSION_ATTRIBUTE, "")
      },
    })
    .transform(page)
  marked.headers.set(CACHE_CONTROL_HEADER, CACHE_CONTROL.PRIVATE)

  return marked
}) satisfies DocumentRewrite
