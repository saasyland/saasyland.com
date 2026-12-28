import { createMiddleware, createServerOnlyFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { getIP, isAPIError } from "better-auth/api"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { getRequestSession, getStoredRequestSession } from "~/src/integrations/better-auth/auth.session"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import type { ErrorCodes } from "~/src/modules/_core/types/error-codes"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { AppError } from "~/src/modules/_core/utils/errors"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { logSecurityEvent } from "~/src/modules/audit-log/audit-log.security"
import { withinRateLimit } from "~/src/modules/rate-limit/rate-limit.server"
import type { User } from "~/src/modules/user/user.types"

import { attemptAsync } from "~/src/lib/errors/result"
import { withRequest } from "~/src/lib/http/with-request"

export const clientAddress = createServerOnlyFn((headers: Headers): string => getIP(headers, auth.options) ?? AUTH.UNKNOWN_CLIENT)

const permissionRefusal = ({
  code,
  request,
  userId,
}: {
  readonly code: ErrorCodes["code"]
  readonly request: Request
  readonly userId: User["select"]["id"]
}): AppError => {
  logSecurityEvent({
    country: requestCountry(request.headers),
    event: LOG_EVENT.SECURITY.PERMISSION_REFUSED,
    outcome: AUDIT_LOG.SECURITY_OUTCOME.REFUSED,
    reason: code,
    userId,
  })

  return new AppError(code)
}

const withAuthErrors = createMiddleware({ type: "function" })
  .middleware([withRequest])
  .server(async ({ next }) => {
    const result = await attemptAsync(() => next())

    if (result.ok) {
      return result.value
    }

    throw isAPIError(result.error) ? new AppError(ERROR_CODES.AUTH_API_ERROR, authErrorKey(result.error)) : result.error
  })

export const authorized = (permission?: Auth["permission"]) =>
  createMiddleware({ type: "function" })
    .middleware([withAuthErrors])
    .server(async ({ next }) => {
      const readSession = permission ? getStoredRequestSession : getRequestSession

      const request = getRequest()

      const session = await readSession(request)
      if (!session) {
        throw new AppError(ERROR_CODES.UNAUTHORIZED)
      }

      const { role, twoFactorEnabled } = session.user
      if (permission && !hasPermission({ permission, role })) {
        throw permissionRefusal({ code: ERROR_CODES.FORBIDDEN, request, userId: session.user.id })
      }

      if (permission && twoFactorEnabled !== true && hasPermission({ permission: { admin: ["access"] }, role })) {
        throw permissionRefusal({ code: ERROR_CODES.TWO_FACTOR_REQUIRED, request, userId: session.user.id })
      }

      return next({ context: { auth: session } })
    })

export const withRateLimit = ({
  max,
  mutationKey,
  window,
}: {
  readonly max: number
  readonly mutationKey: readonly string[]
  readonly window: number
}) =>
  createMiddleware({ type: "function" })
    .middleware([withAuthErrors])
    .server(async ({ context, next }) => {
      if (
        await withinRateLimit({ key: [...mutationKey, clientAddress(context.requestHeaders)].join(":"), limit: max, windowSeconds: window })
      ) {
        return next()
      }

      throw new AppError(ERROR_CODES.TOO_MANY_REQUESTS)
    })
