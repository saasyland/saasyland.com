import { createMiddleware } from "@tanstack/react-start"
import { isAPIError } from "better-auth/api"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { authError } from "~/src/integrations/better-auth/auth.errors"
import { auth } from "~/src/integrations/better-auth/auth.server"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { logPermissionRefusal } from "~/src/modules/audit-log/audit-log.security"
import { needsTwoFactor } from "~/src/modules/two-factor/two-factor.utils"

import { attemptAsync } from "~/src/lib/errors/result"
import { withRequest } from "~/src/lib/http/with-request"

export const withAuthErrors = createMiddleware({ type: "function" })
  .middleware([withRequest])
  .server(async ({ next }) => {
    const result = await attemptAsync(() => next())

    if (result.ok) {
      return result.value
    }

    if (isAPIError(result.error)) {
      throw authError({ code: result.error.body?.code, status: result.error.statusCode })
    }

    throw result.error
  })

export const signedIn = createMiddleware({ type: "function" })
  .middleware([withAuthErrors])
  .server(async ({ context, method, next }) => {
    const session = await auth.api.getSession({
      headers: context.requestHeaders,
      query: { disableCookieCache: method === HTTP.METHOD.POST },
    })

    if (session) {
      return next({ context: { auth: session } })
    }

    throw new AppError(ERROR_CODES.UNAUTHORIZED)
  })

export const authorized = (permission: Auth["permission"]) =>
  createMiddleware({ type: "function" })
    .middleware([withAuthErrors])
    .server(async ({ context, next }) => {
      const headers = context.requestHeaders
      const session = await auth.api.getSession({ headers, query: { disableCookieCache: true } })

      if (session && needsTwoFactor(session.user)) {
        logPermissionRefusal({ headers, reason: ERROR_CODES.TWO_FACTOR_NOT_ENABLED.code, userId: session.user.id })

        throw new AppError(ERROR_CODES.TWO_FACTOR_NOT_ENABLED)
      }

      if (session && hasPermission({ permission, role: session.user.role })) {
        return next({ context: { auth: session } })
      }

      if (session) {
        logPermissionRefusal({ headers, reason: ERROR_CODES.FORBIDDEN.code, userId: session.user.id })

        throw new AppError(ERROR_CODES.FORBIDDEN)
      }

      throw new AppError(ERROR_CODES.UNAUTHORIZED)
    })
