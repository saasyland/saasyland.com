import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { USER_MUTATION_KEYS } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const renameUser = createServerFn({ method: "POST" })
  .middleware([authorized({ user: ["update"] })])
  .validator((input: User["renameUser"]) => userZodSchemas.renameUser.parse(input))
  .handler(async ({ context, data: { name, userId } }) => {
    await auth.api.adminUpdateUser({ body: { data: { name }, userId }, headers: context.requestHeaders })
  })

export const renameUserMutation = mutationOptions({
  mutationFn: (data: User["renameUser"]) => renameUser({ data }),
  mutationKey: USER_MUTATION_KEYS.RENAME,
})
