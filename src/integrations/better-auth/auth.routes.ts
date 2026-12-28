import type { QueryClient } from "@tanstack/react-query"
import { type AnyRouteMatch, type ParsedLocation, redirect } from "@tanstack/react-router"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { hasSessionCookie, removeUserData } from "~/src/integrations/better-auth/auth.session"
import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import type { Router } from "~/src/integrations/tanstack-router/router.types"

import { SESSION } from "~/src/modules/session/session.constants"
import { type getCurrentSession, getCurrentSessionQuery, recheckSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { attemptAsync } from "~/src/lib/errors/result"

import { ROUTES } from "~/src/routes"

interface AuthRouteContext {
  context: Pick<Router["context"], "queryClient">
}

interface ProtectedRouteContext extends AuthRouteContext, Pick<AnyRouteMatch, "cause"> {
  location: Pick<ParsedLocation, "publicHref">
  preload?: boolean
}

type SessionRead = (typeof AUTH.SESSION.READ)[keyof typeof AUTH.SESSION.READ]

interface AuthPageContext extends AuthRouteContext {
  search: Auth["authSearch"]
}

interface GuardRouter {
  readonly invalidate: () => Promise<void>
  readonly isServer: boolean
}

interface SessionCacheEvent {
  readonly queryClient: QueryClient
  readonly router: GuardRouter
}

type RouteSession = Awaited<ReturnType<typeof getCurrentSession>>

const userDataOwners = new WeakMap<QueryClient, string | undefined>()

const revalidations = new WeakMap<QueryClient, RouteSession>()

const ownerOf = (session: RouteSession | undefined): string | undefined => session?.user.id

const isSameSession = ({
  first,
  second,
}: {
  readonly first: RouteSession | undefined
  readonly second: RouteSession | undefined
}): boolean => ownerOf(first) === ownerOf(second) && first?.user.role === second?.user.role

export const recordUserDataOwner = ({ queryClient }: Pick<SessionCacheEvent, "queryClient">): void => {
  if (!userDataOwners.has(queryClient) && queryClient.getQueryState(getCurrentSessionQuery.queryKey)?.status === "success") {
    userDataOwners.set(queryClient, ownerOf(queryClient.getQueryData(getCurrentSessionQuery.queryKey)))
  }
}

const readRouteSession = async ({
  queryClient,
  read,
}: {
  readonly queryClient: QueryClient
  readonly read: SessionRead
}): Promise<RouteSession> => {
  if (read === AUTH.SESSION.READ.FRESH) {
    return queryClient.query({ ...getCurrentSessionQuery, staleTime: 0 })
  }

  if (read === AUTH.SESSION.READ.CURRENT || queryClient.getQueryState(getCurrentSessionQuery.queryKey)?.isInvalidated === true) {
    return queryClient.query(getCurrentSessionQuery)
  }

  const cached = await queryClient.query({ ...getCurrentSessionQuery, staleTime: "static" })
  if (
    queryClient.getQueryCache().find({ exact: true, queryKey: getCurrentSessionQuery.queryKey })?.isStaleByTime(SESSION.STALE_TIME_MS) ===
    true
  ) {
    revalidations.set(queryClient, cached)
    void attemptAsync(() => queryClient.query(getCurrentSessionQuery))
  }

  return cached
}

const reloadRoutes = async ({ queryClient, router }: SessionCacheEvent): Promise<void> => {
  await queryClient.invalidateQueries({ exact: true, queryKey: getCurrentSessionQuery.queryKey, refetchType: "none" })
  await router.invalidate()
}

export const rerouteRevalidatedSession = ({ queryClient, router }: SessionCacheEvent): void => {
  const admitted = revalidations.get(queryClient)

  const state = queryClient.getQueryState(getCurrentSessionQuery.queryKey)
  if (router.isServer || !revalidations.has(queryClient) || state?.fetchStatus !== "idle") {
    return
  }

  revalidations.delete(queryClient)
  if (
    state.status === "success" &&
    !isSameSession({ first: admitted, second: queryClient.getQueryData(getCurrentSessionQuery.queryKey) })
  ) {
    void reloadRoutes({ queryClient, router })
  }
}

const loadRouteSession = async ({
  authRouteContext: {
    context: { queryClient },
  },
  read,
}: {
  readonly authRouteContext: AuthRouteContext
  readonly read: SessionRead
}): Promise<RouteSession> => {
  const session = await readRouteSession({ queryClient, read })

  const owner = ownerOf(session)
  if (userDataOwners.get(queryClient) !== owner) {
    removeUserData(queryClient)
    queryClient.setQueryData(getCurrentSessionQuery.queryKey, session)
    userDataOwners.set(queryClient, owner)
  }

  return session
}

const signInFirst = (search: Auth["authSearch"] & { readonly error?: typeof AUTH.SESSION.EXPIRED_CODE }): never => {
  throw redirect({ replace: true, search, to: ROUTES.AUTH.SIGN_IN })
}

const goToRedirectOrWorkspace = ({
  role,
  search,
}: {
  readonly role: string | null | undefined
  readonly search: Auth["authSearch"]
}): never => {
  if (search.redirect) {
    throw redirect({ href: search.redirect, replace: true })
  }

  throw redirect({ replace: true, to: hasPermission({ permission: { admin: ["access"] }, role }) ? ROUTES.ADMIN.INDEX : ROUTES.APP.INDEX })
}

const requireSession = async ({
  admitted,
  context,
  read,
  search,
}: {
  readonly admitted: boolean
  readonly context: AuthRouteContext
  readonly read: SessionRead
  readonly search: Auth["authSearch"]
}) => {
  const hadSession =
    admitted || Boolean(context.context.queryClient.getQueryData(getCurrentSessionQuery.queryKey)?.user) || hasSessionCookie()

  const session = await loadRouteSession({ authRouteContext: context, read })
  if (session) {
    return session
  }

  return signInFirst(hadSession ? { ...search, error: AUTH.SESSION.EXPIRED_CODE } : search)
}

export const redirectIfSignedIn = async (context: AuthPageContext): Promise<void> => {
  const session = await loadRouteSession({ authRouteContext: context, read: AUTH.SESSION.READ.CURRENT })
  if (session) {
    goToRedirectOrWorkspace({ role: session.user.role, search: context.search })
  }
}

export const redirectIfVerified = async (context: AuthPageContext): Promise<void> => {
  const session = await loadRouteSession({ authRouteContext: context, read: AUTH.SESSION.READ.CURRENT })
  if (session?.user.emailVerified === true) {
    goToRedirectOrWorkspace({ role: session.user.role, search: context.search })
  }
}

export const requireSignedIn = async (context: ProtectedRouteContext) => {
  const session = await requireSession({
    admitted: context.cause === "stay",
    context,
    read: context.preload === true ? AUTH.SESSION.READ.CURRENT : AUTH.SESSION.READ.REVALIDATE,
    search: { redirect: context.location.publicHref },
  })

  return { session, timeZone: session.user.timezone }
}

export const requireAdmin = async (context: ProtectedRouteContext) => {
  const result = await requireSignedIn(context)

  const { role, twoFactorEnabled } = result.session.user
  if (!hasPermission({ permission: { admin: ["access"] }, role })) {
    throw redirect({ replace: true, to: ROUTES.APP.INDEX })
  }

  if (twoFactorEnabled === true) {
    return result
  }

  throw redirect({ replace: true, search: { redirect: context.location.publicHref }, to: ROUTES.AUTH.TWO_FACTOR_SETUP })
}

export const requireStaffTwoFactorSetup = async (
  context: ProtectedRouteContext & {
    search: Auth["authSearch"]
  },
) => {
  const result = await requireSignedIn(context)

  const { role, twoFactorEnabled } = result.session.user
  if (twoFactorEnabled === true || !hasPermission({ permission: { admin: ["access"] }, role })) {
    goToRedirectOrWorkspace({ role, search: context.search })
  }

  return result
}

export const requirePermission =
  (permission: Auth["permission"]) =>
  ({ context: { queryClient } }: AuthRouteContext): void => {
    if (hasPermission({ permission, role: queryClient.getQueryData(getCurrentSessionQuery.queryKey)?.user.role })) {
      return
    }

    throw redirect({ replace: true, to: ROUTES.ADMIN.INDEX })
  }

export const redirectAfterAuth = async (context: AuthPageContext): Promise<never> => {
  const session = await requireSession({ admitted: false, context, read: AUTH.SESSION.READ.FRESH, search: context.search })

  return goToRedirectOrWorkspace({ role: session.user.role, search: context.search })
}

export const recheckRefusedSession = async ({
  error,
  queryClient,
  router,
}: {
  readonly error: unknown
  readonly queryClient: QueryClient
  readonly router: GuardRouter
}): Promise<void> => {
  if (router.isServer || !authZodSchemas.refusal.safeParse(error).success) {
    return
  }

  const admitted = queryClient.getQueryData(getCurrentSessionQuery.queryKey)

  const current = await attemptAsync(() => queryClient.query(recheckSessionQuery))
  if (current.ok && !isSameSession({ first: admitted, second: current.value })) {
    void reloadRoutes({ queryClient, router })
  }
}
