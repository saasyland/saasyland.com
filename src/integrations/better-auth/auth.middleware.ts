import { createMiddleware, createServerOnlyFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { getIP, isAPIError } from "better-auth/api"

import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"
import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { getRequestSession, getStoredRequestSession } from "~/src/integrations/better-auth/auth.session"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { withinRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"

import { withRequest } from "~/src/lib/with-request"

const UNKNOWN_CLIENT = "unknown"

export const clientAddress = createServerOnlyFn((headers: Headers): string => getIP(headers, auth.options) ?? UNKNOWN_CLIENT)

const translateAuthApiError = (error: unknown): never => {
  if (isAPIError(error)) {
    throw new AppError(ERROR_CODES.AUTH_API_ERROR, authErrorKey(error))
  }

  throw error
}

const withAuthErrors = createMiddleware({ type: "function" })
  .middleware([withRequest])
  .server(({ next }) => next().catch(translateAuthApiError))

export const authorized = (permission?: Permission) =>
  createMiddleware({ type: "function" })
    .middleware([withAuthErrors])
    .server(async ({ next }) => {
      const readSession = permission ? getStoredRequestSession : getRequestSession

      const session = await readSession(getRequest())
      if (!session) {
        throw new AppError(ERROR_CODES.UNAUTHORIZED)
      }

      const { role, twoFactorEnabled } = session.user
      if (permission && !hasPermission({ permission, role })) {
        throw new AppError(ERROR_CODES.FORBIDDEN)
      }

      if (permission && twoFactorEnabled !== true && hasPermission({ permission: { admin: ["access"] }, role })) {
        throw new AppError(ERROR_CODES.TWO_FACTOR_REQUIRED)
      }

      return next({ context: { auth: session } })
    })

export const withRateLimit = ({ kind, max, window }: { readonly kind: string; readonly max: number; readonly window: number }) =>
  createMiddleware({ type: "function" })
    .middleware([withAuthErrors])
    .server(async ({ context, next }) => {
      if (!(await withinRateLimit({ key: `${kind}:${clientAddress(context.requestHeaders)}`, limit: max, windowSeconds: window }))) {
        throw new AppError(ERROR_CODES.TOO_MANY_REQUESTS)
      }

      return next()
    })
