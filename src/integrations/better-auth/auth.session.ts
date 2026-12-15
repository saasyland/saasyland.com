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

type RequestSession = ReturnType<typeof auth.api.getSession>

const requestSessions = new WeakMap<Request, RequestSession>()
const storedSessions = new WeakMap<Request, RequestSession>()

const memoizedSession = (sessions: WeakMap<Request, RequestSession>, request: Request, disableCookieCache: boolean): RequestSession => {
  const cached = sessions.get(request)
  if (cached) {
    return cached
  }
  const session = auth.api.getSession({ headers: request.headers, query: { disableCookieCache } })
  sessions.set(request, session)
  return session
}

export const getRequestSession = createServerOnlyFn((request: Request) =>
  memoizedSession(requestSessions, request, request.method !== "GET"),
)

export const getStoredSession = createServerOnlyFn((request: Request) => memoizedSession(storedSessions, request, true))

export const hasSessionCookie = createIsomorphicFn()
  .server(() => getSessionCookie(getRequest(), { cookiePrefix: APP_SLUG }) !== null)
  .client(() => false)

const isUserData = ({ meta }: { readonly meta?: { readonly public?: true } | undefined }): boolean => meta?.public !== true

export const removeUserData = (queryClient: QueryClient): void => {
  queryClient.getMutationCache().clear()
  queryClient.removeQueries({ predicate: isUserData })
}

export const refreshUserData = (queryClient: QueryClient): Promise<void> => queryClient.invalidateQueries({ predicate: isUserData })
