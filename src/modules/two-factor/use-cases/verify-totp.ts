import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { TWO_FACTOR_MUTATION_KEYS } from "~/src/modules/two-factor/two-factor.constants"
import type { TwoFactor } from "~/src/modules/two-factor/two-factor.types"
import { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"

export const verifyTotp = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: "verify-totp" })])
  .validator((input: TwoFactor["verifyTotp"]) => twoFactorZodSchemas.verifyTotp.parse(input))
  .handler(({ context, data }) =>
    auth.api.verifyTOTP({
      body: data,
      headers: context.requestHeaders,
    }),
  )

export const verifyTotpMutation = mutationOptions({
  mutationFn: (data: TwoFactor["verifyTotp"]) => verifyTotp({ data }),
  mutationKey: TWO_FACTOR_MUTATION_KEYS.VERIFY_TOTP,
})
