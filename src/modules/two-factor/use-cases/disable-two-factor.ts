import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import type { Account } from "~/src/modules/account/account.types"
import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"

export const disableTwoFactor = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: TWO_FACTOR.MUTATION_KEYS.DISABLE }), authorized()])
  .validator((input: Account["passwordInput"]) => accountZodSchemas.passwordInput.parse(input))
  .handler(({ context, data }) =>
    auth.api.disableTwoFactor({
      body: { password: data.password },
      headers: context.requestHeaders,
    }),
  )

export const disableTwoFactorMutation = mutationOptions({
  mutationFn: (data: Account["passwordInput"]) => disableTwoFactor({ data }),
  mutationKey: TWO_FACTOR.MUTATION_KEYS.DISABLE,
})
