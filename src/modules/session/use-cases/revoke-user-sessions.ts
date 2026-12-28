import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { SESSION } from "~/src/modules/session/session.constants"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const revokeUserSessions = createServerFn({ method: "POST" })
  .middleware([authorized({ session: ["revoke"] })])
  .validator((input: User["userIdInput"]) => userZodSchemas.userIdInput.parse(input))
  .handler(({ context, data }) => auth.api.revokeUserSessions({ body: data, headers: context.requestHeaders }))

export const revokeUserSessionsMutation = mutationOptions({
  mutationFn: (data: User["userIdInput"]) => revokeUserSessions({ data }),
  mutationKey: SESSION.MUTATION_KEYS.REVOKE_USER_SESSIONS,
})
