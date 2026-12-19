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

const cachedSessions = new WeakMap<Request, ReturnType<typeof auth.api.getSession>>()
const storedSessions = new WeakMap<Request, ReturnType<typeof auth.api.getSession>>()

const readSession = ({ fromStorage, request }: { readonly fromStorage: boolean; readonly request: Request }) => {
  const sessions = fromStorage ? storedSessions : cachedSessions

  const read = sessions.get(request)
  if (read) {
    return read
  }

  const session = auth.api.getSession({ headers: request.headers, query: { disableCookieCache: fromStorage } })
  sessions.set(request, session)

  return session
}

export const getRequestSession = createServerOnlyFn((request: Request) => readSession({ fromStorage: request.method !== "GET", request }))

export const getStoredRequestSession = createServerOnlyFn((request: Request) => readSession({ fromStorage: true, request }))

export const hasSessionCookie = createIsomorphicFn()
  .server(() => getSessionCookie(getRequest(), { cookiePrefix: APP_SLUG, cookieSecurity: auth.options.advanced.cookieSecurity }) !== null)
  .client(() => false)

const isUserData = ({ meta }: { readonly meta?: { readonly public?: true } | undefined }): boolean => meta?.public !== true

export const removeUserData = (queryClient: QueryClient): void => {
  queryClient.getMutationCache().clear()
  queryClient.removeQueries({ predicate: isUserData })
}

export const refreshUserData = (queryClient: QueryClient): Promise<void> => queryClient.invalidateQueries({ predicate: isUserData })
