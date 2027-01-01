import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin } from "better-auth"
import { APIError, createAuthMiddleware } from "better-auth/api"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"

const refuseInvalidInput = createAuthMiddleware(async ({ body, path }) => {
  const result = await authZodSchemas.requestBodies[path]?.safeParseAsync(body)

  if (result?.error) {
    throw APIError.from(HTTP.STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR)
  }
})

export const inputPolicyPlugin = () =>
  ({
    hooks: { before: [{ handler: refuseInvalidInput, matcher: () => true }] },
    id: "input-policy",
  }) satisfies BetterAuthPlugin
