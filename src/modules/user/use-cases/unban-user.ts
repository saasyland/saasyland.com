import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const unbanUser = createServerFn({ method: "POST" })
  .middleware([authorized({ user: ["ban"] })])
  .validator((input: User["userIdInput"]) => userZodSchemas.userIdInput.parse(input))
  .handler(async ({ context, data }) => {
    await auth.api.unbanUser({ body: data, headers: context.requestHeaders })
  })

export const unbanUserMutation = mutationOptions({
  mutationFn: (data: User["userIdInput"]) => unbanUser({ data }),
  mutationKey: USER.MUTATION_KEYS.UNBAN,
})
