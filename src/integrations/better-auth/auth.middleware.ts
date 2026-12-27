import { createMiddleware, createServerOnlyFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { getIP, isAPIError } from "better-auth/api"

import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"
import { UNKNOWN_CLIENT } from "~/src/integrations/better-auth/auth.constants"
import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { getRequestSession, getStoredRequestSession } from "~/src/integrations/better-auth/auth.session"

import { ERROR_CODES, type ErrorCode } from "~/src/modules/_core/constants/errors"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { AppError } from "~/src/modules/_core/utils/errors"
import { SECURITY_OUTCOME } from "~/src/modules/audit-log/audit-log.constants"
import { logSecurityEvent } from "~/src/modules/audit-log/audit-log.security"
import { withinRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"
import type { User } from "~/src/modules/user/user.types"

import { attemptAsync } from "~/src/lib/errors/result"
import { withRequest } from "~/src/lib/http/with-request"

export const clientAddress = createServerOnlyFn((headers: Headers): string => getIP(headers, auth.options) ?? UNKNOWN_CLIENT)

const permissionRefusal = ({
  code,
  request,
  userId,
}: {
  readonly code: ErrorCode
  readonly request: Request
  readonly userId: User["select"]["id"]
}): AppError => {
  logSecurityEvent({
    country: requestCountry(request.headers),
    event: LOG_EVENT.SECURITY.PERMISSION_REFUSED,
    outcome: SECURITY_OUTCOME.REFUSED,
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

export const authorized = (permission?: Permission) =>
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

export const withRateLimit = ({ kind, max, window }: { readonly kind: string; readonly max: number; readonly window: number }) =>
  createMiddleware({ type: "function" })
    .middleware([withAuthErrors])
    .server(async ({ context, next }) => {
      if (await withinRateLimit({ key: `${kind}:${clientAddress(context.requestHeaders)}`, limit: max, windowSeconds: window })) {
        return next()
      }

      throw new AppError(ERROR_CODES.TOO_MANY_REQUESTS)
    })
