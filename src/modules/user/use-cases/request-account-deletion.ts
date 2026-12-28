import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const requestAccountDeletion = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: USER.MUTATION_KEYS.REQUEST_ACCOUNT_DELETION }), authorized()])
  .validator((input: User["requestAccountDeletion"]) => userZodSchemas.requestAccountDeletion.parse(input))
  .handler(({ context, data }) => auth.api.deleteUser({ body: data, headers: context.requestHeaders }))

export const requestAccountDeletionMutation = mutationOptions({
  mutationFn: (data: User["requestAccountDeletion"]) => requestAccountDeletion({ data }),
  mutationKey: USER.MUTATION_KEYS.REQUEST_ACCOUNT_DELETION,
})
