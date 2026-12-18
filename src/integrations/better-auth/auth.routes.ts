import { type QueryClient, noop } from "@tanstack/react-query"
import { type AnyRouteMatch, type ParsedLocation, redirect } from "@tanstack/react-router"
import * as zod from "zod"

import { type Permission, hasPermission, lacksStaffTwoFactor } from "~/src/integrations/better-auth/auth.access"
import { SESSION_EXPIRED_CODE } from "~/src/integrations/better-auth/auth.errors"
import { hasSessionCookie, removeUserData } from "~/src/integrations/better-auth/auth.session"
import type { AuthSearch } from "~/src/integrations/better-auth/auth.zod"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { SESSION_STALE_TIME_MS } from "~/src/modules/session/session.constants"
import { type getCurrentSession, getCurrentSessionQuery, recheckSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import type { RouterContext } from "~/src/router"
import { ROUTES } from "~/src/routes"

interface AuthRouteContext {
  context: RouterContext
}

interface ProtectedRouteContext extends AuthRouteContext, Pick<AnyRouteMatch, "cause"> {
  location: Pick<ParsedLocation, "publicHref">
  preload?: boolean
}

type SessionRead = "current" | "fresh" | "revalidate"

interface PagePermission {
  readonly permission?: Permission
}

interface AuthPageContext extends AuthRouteContext {
  search: AuthSearch
}

interface GuardRouter {
  readonly invalidate: () => Promise<void>
  readonly isServer: boolean
}

interface StaffSetupContext extends ProtectedRouteContext {
  search: AuthSearch
}

interface RefusalRecheck {
  readonly error: unknown
  readonly queryClient: QueryClient
  readonly router: GuardRouter
}

interface SessionCacheEvent {
  readonly queryClient: QueryClient
  readonly router: GuardRouter
}

type RouteSession = Awaited<ReturnType<typeof getCurrentSession>>

const refusalSchema = zod.object({ message: zod.enum([ERROR_CODES.FORBIDDEN, ERROR_CODES.UNAUTHORIZED]) })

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
  if (read === "fresh") {
    return queryClient.query({ ...getCurrentSessionQuery, staleTime: 0 })
  }

  if (read === "current" || queryClient.getQueryState(getCurrentSessionQuery.queryKey)?.isInvalidated === true) {
    return queryClient.query(getCurrentSessionQuery)
  }

  const cached = await queryClient.query({ ...getCurrentSessionQuery, staleTime: "static" })
  if (
    queryClient.getQueryCache().find({ exact: true, queryKey: getCurrentSessionQuery.queryKey })?.isStaleByTime(SESSION_STALE_TIME_MS) ===
    true
  ) {
    revalidations.set(queryClient, cached)
    void queryClient.query(getCurrentSessionQuery).catch(noop)
  }

  return cached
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
    void queryClient
      .invalidateQueries({ exact: true, queryKey: getCurrentSessionQuery.queryKey, refetchType: "none" })
      .then(() => router.invalidate())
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

const isAdmin = (role: string | null | undefined): boolean => hasPermission({ permission: { admin: ["access"] }, role })

export const opensPage = ({
  pagePermission: { permission },
  role,
}: {
  readonly pagePermission: PagePermission
  readonly role: string | null | undefined
}): boolean => permission === undefined || hasPermission({ permission, role })

const signInFirst = (search: AuthSearch & { readonly error?: typeof SESSION_EXPIRED_CODE }): never => {
  throw redirect({ replace: true, search, to: ROUTES.AUTH.SIGN_IN })
}

const goToRedirectOrWorkspace = ({ role, search }: { readonly role: string | null | undefined; readonly search: AuthSearch }): never => {
  if (search.redirect !== undefined) {
    throw redirect({ href: search.redirect, replace: true })
  }

  throw redirect({ replace: true, to: isAdmin(role) ? ROUTES.ADMIN.INDEX : ROUTES.APP.INDEX })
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
  readonly search: AuthSearch
}) => {
  const hadSession =
    admitted || context.context.queryClient.getQueryData(getCurrentSessionQuery.queryKey)?.user !== undefined || hasSessionCookie()

  const session = await loadRouteSession({ authRouteContext: context, read })
  if (!session) {
    return signInFirst(hadSession ? { ...search, error: SESSION_EXPIRED_CODE } : search)
  }

  return session
}

export const redirectIfSignedIn = async (context: AuthPageContext): Promise<void> => {
  const session = await loadRouteSession({ authRouteContext: context, read: "current" })
  if (session) {
    goToRedirectOrWorkspace({ role: session.user.role, search: context.search })
  }
}

export const redirectIfVerified = async (context: AuthPageContext): Promise<void> => {
  const session = await loadRouteSession({ authRouteContext: context, read: "current" })
  if (session?.user.emailVerified === true) {
    goToRedirectOrWorkspace({ role: session.user.role, search: context.search })
  }
}

export const requireSignedIn = async (context: ProtectedRouteContext) => ({
  session: await requireSession({
    admitted: context.cause === "stay",
    context,
    read: context.preload === true ? "current" : "revalidate",
    search: { redirect: context.location.publicHref },
  }),
})

export const requireAdmin = async (context: ProtectedRouteContext) => {
  const result = await requireSignedIn(context)
  if (!isAdmin(result.session.user.role)) {
    throw redirect({ replace: true, to: ROUTES.APP.INDEX })
  }

  if (lacksStaffTwoFactor(result.session.user)) {
    throw redirect({ replace: true, search: { redirect: context.location.publicHref }, to: ROUTES.AUTH.TWO_FACTOR_SETUP })
  }

  return result
}

export const requireStaffTwoFactorSetup = async (context: StaffSetupContext) => {
  const result = await requireSignedIn(context)
  if (!lacksStaffTwoFactor(result.session.user)) {
    goToRedirectOrWorkspace({ role: result.session.user.role, search: context.search })
  }

  return result
}

export const requirePermission =
  (permission: Permission) =>
  ({ context: { queryClient } }: AuthRouteContext): void => {
    if (!hasPermission({ permission, role: queryClient.getQueryData(getCurrentSessionQuery.queryKey)?.user.role })) {
      throw redirect({ replace: true, to: ROUTES.ADMIN.INDEX })
    }
  }

export const redirectAfterAuth = async (context: AuthPageContext): Promise<never> => {
  const session = await requireSession({ admitted: false, context, read: "fresh", search: context.search })

  return goToRedirectOrWorkspace({ role: session.user.role, search: context.search })
}

export const recheckRefusedSession = async ({ error, queryClient, router }: RefusalRecheck): Promise<void> => {
  if (router.isServer || !refusalSchema.safeParse(error).success) {
    return
  }

  const admitted = queryClient.getQueryData(getCurrentSessionQuery.queryKey)

  const current = await queryClient.query(recheckSessionQuery).catch(() => admitted)
  if (!isSameSession({ first: admitted, second: current })) {
    await queryClient.invalidateQueries({ exact: true, queryKey: getCurrentSessionQuery.queryKey, refetchType: "none" })
    await router.invalidate()
  }
}
