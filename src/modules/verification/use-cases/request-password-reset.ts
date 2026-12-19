import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { VERIFICATION_MUTATION_KEYS } from "~/src/modules/verification/verification.constants"
import type { Verification } from "~/src/modules/verification/verification.types"
import { verificationZodSchemas } from "~/src/modules/verification/verification.zod"

export const requestPasswordReset = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: "request-password-reset" })])
  .validator((input: Verification["requestPasswordReset"]) => verificationZodSchemas.requestPasswordReset.parse(input))
  .handler(async ({ context, data }) => {
    await auth.api.requestPasswordReset({ body: data, headers: context.requestHeaders })

    return { sent: true } as const
  })

export const requestPasswordResetMutation = mutationOptions({
  mutationFn: (data: Verification["requestPasswordReset"]) => requestPasswordReset({ data }),
  mutationKey: VERIFICATION_MUTATION_KEYS.REQUEST_PASSWORD_RESET,
})
