import "@tanstack/react-start/server-only"

import type { Workers } from "~/src/integrations/cloudflare-workers/workers.types"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME } from "~/src/modules/_core/constants/time"
import { SESSION } from "~/src/modules/session/session.constants"
import { sessionZodSchemas } from "~/src/modules/session/session.zod"

import { readCookie } from "~/src/lib/http/cookie"

export const capSessionExpiry = <Data extends object>({ data, session }: { readonly data: Data; readonly session: unknown }): Data => {
  const refresh = sessionZodSchemas.sessionRefresh.safeParse({ data, session })

  if (refresh.success) {
    const end = new Date(refresh.data.session.createdAt.getTime() + SESSION.LIFETIME.ABSOLUTE_SECONDS * TIME.MILLISECONDS_PER_SECOND)

    return refresh.data.data.expiresAt > end ? { ...data, expiresAt: end } : data
  }

  return data
}

export const carriesSessionCookie = (request: Request): boolean =>
  SESSION.COOKIE_NAMES.some((name) => Boolean(readCookie({ header: request.headers.get("Cookie"), name })))

export const markSession = ({ page, request }: Workers["renderedPage"]): Response => {
  if (carriesSessionCookie(request)) {
    const marked = new HTMLRewriter()
      .on("html", {
        element: (html) => {
          html.setAttribute(SESSION.ATTRIBUTE, "")
        },
      })
      .transform(page)
    marked.headers.set(HTTP.HEADER.CACHE_CONTROL, HTTP.CACHE_CONTROL.PRIVATE)

    return marked
  }

  return page
}
