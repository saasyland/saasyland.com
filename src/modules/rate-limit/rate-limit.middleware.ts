import { createMiddleware, createServerOnlyFn } from "@tanstack/react-start"
import { getIP } from "better-auth/api"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"
import { withinRateLimit } from "~/src/modules/rate-limit/rate-limit.server"

import { withRequest } from "~/src/lib/http/with-request"

export const clientAddress = createServerOnlyFn((headers: Headers): string => getIP(headers, auth.options) ?? AUTH.UNKNOWN_CLIENT)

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
    .middleware([withRequest])
    .server(async ({ context, next }) => {
      if (
        await withinRateLimit({ key: [...mutationKey, clientAddress(context.requestHeaders)].join(":"), limit: max, windowSeconds: window })
      ) {
        return next()
      }

      throw new AppError(ERROR_CODES.TOO_MANY_REQUESTS)
    })
