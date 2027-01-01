import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin } from "better-auth"
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"

import { ROUTES } from "~/src/routes"

const requireVerifiedEmail = createAuthMiddleware(async (ctx) => {
  const session = await getSessionFromCtx(ctx, { disableCookieCache: true })

  if (session?.user.emailVerified === false) {
    throw APIError.from(HTTP.STATUS.FORBIDDEN, ERROR_CODES.EMAIL_NOT_VERIFIED)
  }
})

export const verifiedCustomerPlugin = () =>
  ({
    hooks: {
      before: [{ handler: requireVerifiedEmail, matcher: ({ path }) => Boolean(path?.startsWith(ROUTES.API.AUTH.POLAR.CUSTOMER)) }],
    },
    id: "verified-customer",
  }) satisfies BetterAuthPlugin
