import { redirect } from "@tanstack/react-router"
import { createIsomorphicFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { getSessionCookie } from "better-auth/cookies"

import { hasPermission, pagePermissions } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { needsTwoFactor } from "~/src/modules/two-factor/two-factor.utils"

import { workspaceOf } from "~/src/lib/account/visitor-workspace"
import { attemptAsync } from "~/src/lib/errors/result"

import { ROUTES } from "~/src/routes"

const hasSessionCookie = createIsomorphicFn()
  .server(() => Boolean(getSessionCookie(getRequest(), { cookiePrefix: auth.options.advanced.cookiePrefix })))
  .client(() => false)

export const requireSignedIn = async ({
  cause,
  context: { queryClient },
  location,
}: Pick<Auth["guard"], "cause" | "context" | "location">) => {
  const cachedSession = queryClient.getQueryData(currentSessionQuery.queryKey)
  const hadSession = cause === "stay" || Boolean(cachedSession) || hasSessionCookie()

  const session = await queryClient.query({ ...currentSessionQuery, staleTime: Infinity })
  if (session) {
    void attemptAsync(() => queryClient.query(currentSessionQuery))

    return { session, timeZone: session.user.timezone }
  }

  const notice = hadSession ? { error: ERROR_CODES.SESSION_EXPIRED.code } : {}
  throw redirect({ replace: true, search: { redirect: location.publicHref, ...notice }, to: ROUTES.AUTH.SIGN_IN })
}

export const requireAdmin = ({ location, matches, user }: Pick<Auth["guard"], "location" | "matches" | "user">): void => {
  if (needsTwoFactor(user)) {
    throw redirect({ replace: true, search: { redirect: location.publicHref }, to: ROUTES.AUTH.TWO_FACTOR_SETUP })
  }

  const permissions: Auth["permission"][] = [{ admin: ["access"] }, ...pagePermissions(matches)]
  if (permissions.every((permission) => hasPermission({ permission, role: user.role }))) {
    return
  }

  throw redirect({ replace: true, to: workspaceOf(user.role) })
}

export const redirectIfSignedIn = async ({ context }: Pick<Auth["guard"], "context">): Promise<void> => {
  const session = await context.queryClient.query(currentSessionQuery)
  if (session) {
    throw redirect({ replace: true, to: ROUTES.AUTH.CALLBACK })
  }
}
