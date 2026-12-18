import type { DocumentRewrite } from "~/src/platform/worker/document-rewrites"

import { SESSION_ATTRIBUTE, SESSION_COOKIE_NAMES } from "~/src/modules/session/session.constants"

import { readCookie } from "~/src/lib/cookie"

export const carriesSessionCookie = (request: Request): boolean =>
  SESSION_COOKIE_NAMES.some((name) => Boolean(readCookie({ header: request.headers.get("Cookie"), name })))

export const markSession = ((page: Response, { request }: { readonly request: Request }): Response => {
  if (!carriesSessionCookie(request)) {
    return page
  }

  return new HTMLRewriter()
    .on("html", {
      element: (html) => {
        html.setAttribute(SESSION_ATTRIBUTE, "")
      },
    })
    .transform(page)
}) satisfies DocumentRewrite
