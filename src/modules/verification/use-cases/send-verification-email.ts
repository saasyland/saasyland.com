import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import type { Verification } from "~/src/modules/verification/verification.types"
import { verificationZodSchemas } from "~/src/modules/verification/verification.zod"

export const sendVerificationEmail = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: VERIFICATION.MUTATION_KEYS.SEND_EMAIL })])
  .validator((input: Verification["sendVerificationEmail"]) => verificationZodSchemas.sendVerificationEmail.parse(input))
  .handler(async ({ context, data }) => {
    await auth.api.sendVerificationEmail({ body: data, headers: context.requestHeaders })

    return { sent: true } as const
  })

export const sendVerificationEmailMutation = mutationOptions({
  mutationFn: (data: Verification["sendVerificationEmail"]) => sendVerificationEmail({ data }),
  mutationKey: VERIFICATION.MUTATION_KEYS.SEND_EMAIL,
})
