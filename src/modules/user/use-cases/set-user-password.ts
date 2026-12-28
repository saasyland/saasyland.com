import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const setUserPassword = createServerFn({ method: "POST" })
  .middleware([
    withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: USER.MUTATION_KEYS.SET_PASSWORD }),
    authorized({ user: ["set-password"] }),
  ])
  .validator((input: User["setUserPassword"]) => userZodSchemas.setUserPassword.parse(input))
  .handler(({ context, data }) => auth.api.setUserPassword({ body: data, headers: context.requestHeaders }))

export const setUserPasswordMutation = mutationOptions({
  mutationFn: (data: User["setUserPassword"]) => setUserPassword({ data }),
  mutationKey: USER.MUTATION_KEYS.SET_PASSWORD,
})
