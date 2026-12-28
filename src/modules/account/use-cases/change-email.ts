import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"
import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"

export const changeEmail = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_EMAIL }), authorized()])
  .validator((input: Account["changeEmail"]) => accountZodSchemas.changeEmail.parse(input))
  .handler(({ context, data }) => auth.api.changeEmail({ body: data, headers: context.requestHeaders }))

export const changeEmailMutation = mutationOptions({
  mutationFn: (data: Account["changeEmail"]) => changeEmail({ data }),
  mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_EMAIL,
})
