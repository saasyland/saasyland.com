import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { TWO_FACTOR_MUTATION_KEYS } from "~/src/modules/two-factor/two-factor.constants"
import type { TwoFactor } from "~/src/modules/two-factor/two-factor.types"
import { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"

export const enableTwoFactor = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: "enable-two-factor" }), authorized()])
  .validator((input: TwoFactor["enableTwoFactor"]) => twoFactorZodSchemas.enableTwoFactor.parse(input))
  .handler(({ context, data }) =>
    auth.api.enableTwoFactor({
      body: { password: data.password },
      headers: context.requestHeaders,
    }),
  )

export const enableTwoFactorMutation = mutationOptions({
  mutationFn: (data: TwoFactor["enableTwoFactor"]) => enableTwoFactor({ data }),
  mutationKey: TWO_FACTOR_MUTATION_KEYS.ENABLE,
})
