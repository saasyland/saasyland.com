import type { QueryClient } from "@tanstack/react-query"
import { createIsomorphicFn, createServerOnlyFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { getSessionCookie } from "better-auth/cookies"

import { auth } from "~/src/integrations/better-auth/auth.server"

import { APP_SLUG } from "~/src/presentation/branding"

declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: { public?: true }
  }
}

const requestSessions = new WeakMap<Request, ReturnType<typeof auth.api.getSession>>()

export const getRequestSession = createServerOnlyFn((request: Request) => {
  const cached = requestSessions.get(request)
  if (cached) {
    return cached
  }

  const session = auth.api.getSession({ headers: request.headers, query: { disableCookieCache: request.method !== "GET" } })
  requestSessions.set(request, session)

  return session
})

export const hasSessionCookie = createIsomorphicFn()
  .server(() => getSessionCookie(getRequest(), { cookiePrefix: APP_SLUG }) !== null)
  .client(() => false)

const isUserData = ({ meta }: { readonly meta?: { readonly public?: true } | undefined }): boolean => meta?.public !== true

export const removeUserData = (queryClient: QueryClient): void => {
  queryClient.getMutationCache().clear()
  queryClient.removeQueries({ predicate: isUserData })
}

export const refreshUserData = (queryClient: QueryClient): Promise<void> => queryClient.invalidateQueries({ predicate: isUserData })
