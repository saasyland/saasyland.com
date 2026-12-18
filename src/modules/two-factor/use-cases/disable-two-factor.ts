import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { TWO_FACTOR_MUTATION_KEYS } from "~/src/modules/two-factor/two-factor.constants"
import type { TwoFactor } from "~/src/modules/two-factor/two-factor.types"
import { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"

export const disableTwoFactor = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: "disable-two-factor" }), authorized()])
  .validator((input: TwoFactor["disableTwoFactor"]) => twoFactorZodSchemas.disableTwoFactor.parse(input))
  .handler(({ context, data }) =>
    auth.api.disableTwoFactor({
      body: { password: data.password },
      headers: context.requestHeaders,
    }),
  )

export const disableTwoFactorMutation = mutationOptions({
  mutationFn: (data: TwoFactor["disableTwoFactor"]) => disableTwoFactor({ data }),
  mutationKey: TWO_FACTOR_MUTATION_KEYS.DISABLE,
})
