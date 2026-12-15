import { createMiddleware, createServerOnlyFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { getIP } from "better-auth/api"

import { type Permission, hasPermission, lacksStaffTwoFactor } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { getRequestSession } from "~/src/integrations/better-auth/auth.session"

import { AppError, ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { withinRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"

import { withRequest } from "~/src/lib/with-request"

const UNKNOWN_CLIENT = "unknown"

export const clientAddress = createServerOnlyFn((headers: Headers): string => getIP(headers, auth.options) ?? UNKNOWN_CLIENT)

export const authorized = (permission?: Permission) =>
  createMiddleware({ type: "function" })
    .middleware([withRequest])
    .server(async ({ next }) => {
      const session = await getRequestSession(getRequest())
      if (!session) {
        throw new AppError(ERROR_CODES.UNAUTHORIZED)
      }
      if (permission && !hasPermission({ permission, role: session.user.role })) {
        throw new AppError(ERROR_CODES.FORBIDDEN)
      }
      if (permission && lacksStaffTwoFactor(session.user)) {
        throw new AppError(ERROR_CODES.TWO_FACTOR_REQUIRED)
      }
      return next({ context: { auth: session } })
    })

export const withRateLimit = (kind: string, { max, window }: { readonly max: number; readonly window: number }) =>
  createMiddleware({ type: "function" })
    .middleware([withRequest])
    .server(async ({ context, next }) => {
      if (!(await withinRateLimit({ key: `${kind}:${clientAddress(context.requestHeaders)}`, limit: max, windowSeconds: window }))) {
        throw new AppError(ERROR_CODES.TOO_MANY_REQUESTS)
      }
      return next()
    })
