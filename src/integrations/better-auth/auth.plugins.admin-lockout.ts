import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin } from "better-auth"
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { endAdminSessions } from "~/src/modules/session/use-cases/end-admin-sessions"

import { ROUTES } from "~/src/routes"

const PATHS_THAT_TAKE_ACCESS = new Set<string | undefined>([
  ROUTES.API.AUTH.ADMIN_BAN_USER,
  ROUTES.API.AUTH.ADMIN_REMOVE_USER,
  ROUTES.API.AUTH.ADMIN_SET_ROLE,
])

const refuseOwnRoleChange = createAuthMiddleware(async (ctx) => {
  const session = await getSessionFromCtx(ctx)

  if (session?.user.id === authZodSchemas.userTarget.parse(ctx.body).userId) {
    throw APIError.from(HTTP.STATUS.FORBIDDEN, ERROR_CODES.YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE)
  }
})

const signOutAdminFirst = createAuthMiddleware(async (ctx) => {
  const caller = await getSessionFromCtx(ctx)

  if (caller) {
    await endAdminSessions({ callerSessionId: caller.session.id, userId: authZodSchemas.userTarget.parse(ctx.body).userId })
  }
})

export const adminLockoutPlugin = () =>
  ({
    hooks: {
      before: [
        { handler: refuseOwnRoleChange, matcher: ({ path }) => path === ROUTES.API.AUTH.ADMIN_SET_ROLE },
        { handler: signOutAdminFirst, matcher: ({ path }) => PATHS_THAT_TAKE_ACCESS.has(path) },
      ],
    },
    id: "admin-lockout",
  }) satisfies BetterAuthPlugin
