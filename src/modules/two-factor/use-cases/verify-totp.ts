import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"
import type { TwoFactor } from "~/src/modules/two-factor/two-factor.types"
import { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"

export const verifyTotp = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: TWO_FACTOR.MUTATION_KEYS.VERIFY_TOTP })])
  .validator((input: TwoFactor["verifyTotp"]) => twoFactorZodSchemas.verifyTotp.parse(input))
  .handler(async ({ context, data }) => {
    await auth.api.verifyTOTP({ body: data, headers: context.requestHeaders })
  })

export const verifyTotpMutation = mutationOptions({
  mutationFn: (data: TwoFactor["verifyTotp"]) => verifyTotp({ data }),
  mutationKey: TWO_FACTOR.MUTATION_KEYS.VERIFY_TOTP,
})
