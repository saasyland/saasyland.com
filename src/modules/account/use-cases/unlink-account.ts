import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"
import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"

export const unlinkAccount = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: ACCOUNT.MUTATION_KEYS.UNLINK }), authorized()])
  .validator((input: Account["unlinkAccount"]) => accountZodSchemas.unlinkAccount.parse(input))
  .handler(({ context, data }) => auth.api.unlinkAccount({ body: data, headers: context.requestHeaders }))

export const unlinkAccountMutation = mutationOptions({
  mutationFn: (data: Account["unlinkAccount"]) => unlinkAccount({ data }),
  mutationKey: ACCOUNT.MUTATION_KEYS.UNLINK,
})
