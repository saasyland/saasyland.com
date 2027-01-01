import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin } from "better-auth"
import { createAuthMiddleware } from "better-auth/api"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { isReadRequest } from "~/src/lib/http/http"

const ignoreCachedSession = createAuthMiddleware((ctx) => {
  const headers = new Headers(ctx.headers)
  const cookies = headers.get("cookie")?.split(AUTH.COOKIE_SEPARATOR) ?? []
  const kept = cookies.filter((cookie) => !cookie.startsWith(ctx.context.authCookies.sessionData.name))
  headers.set("cookie", kept.join("; "))

  return Promise.resolve({ context: { headers } })
})

export const writeSessionPlugin = () =>
  ({
    hooks: { before: [{ handler: ignoreCachedSession, matcher: ({ request }) => Boolean(request && !isReadRequest(request)) }] },
    id: "write-session",
  }) satisfies BetterAuthPlugin
