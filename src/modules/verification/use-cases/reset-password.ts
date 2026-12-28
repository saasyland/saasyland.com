import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import type { Verification } from "~/src/modules/verification/verification.types"
import { verificationZodSchemas } from "~/src/modules/verification/verification.zod"

export const resetPassword = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.TOKEN, mutationKey: VERIFICATION.MUTATION_KEYS.RESET_PASSWORD })])
  .validator((input: Verification["resetPassword"]) => verificationZodSchemas.resetPassword.parse(input))
  .handler(({ context, data }) => {
    const { password, token } = data

    return auth.api.resetPassword({
      body: { newPassword: password, token },
      headers: context.requestHeaders,
    })
  })

export const resetPasswordMutation = mutationOptions({
  mutationFn: (data: Verification["resetPassword"]) => resetPassword({ data }),
  mutationKey: VERIFICATION.MUTATION_KEYS.RESET_PASSWORD,
})
