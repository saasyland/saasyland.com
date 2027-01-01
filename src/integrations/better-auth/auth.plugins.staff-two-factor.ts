import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin } from "better-auth"
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { logPermissionRefusal } from "~/src/modules/audit-log/audit-log.security"
import { needsTwoFactor } from "~/src/modules/two-factor/two-factor.utils"

import { ROUTES } from "~/src/routes"

const requireStaffTwoFactor = createAuthMiddleware(async (ctx) => {
  const session = authZodSchemas.staffSession.safeParse(await getSessionFromCtx(ctx, { disableCookieCache: true }))

  if (session.success && needsTwoFactor(session.data.user)) {
    logPermissionRefusal({
      headers: ctx.headers,
      method: ctx.path,
      reason: ERROR_CODES.TWO_FACTOR_NOT_ENABLED.code,
      userId: session.data.user.id,
    })

    throw APIError.from(HTTP.STATUS.FORBIDDEN, ERROR_CODES.TWO_FACTOR_NOT_ENABLED)
  }
})

export const staffTwoFactorPlugin = () =>
  ({
    hooks: {
      before: [
        {
          handler: requireStaffTwoFactor,
          matcher: ({ path }) => Boolean(path?.startsWith(ROUTES.API.AUTH.ADMIN_BASE) && path !== ROUTES.API.AUTH.ADMIN_STOP_IMPERSONATING),
        },
      ],
    },
    id: "staff-two-factor",
  }) satisfies BetterAuthPlugin
