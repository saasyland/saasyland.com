import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

export const deleteUserMutation = mutationOptions({
  mutationFn: (data: User["userIdInput"]) => authClient.admin.removeUser(data),
  mutationKey: USER.MUTATION_KEYS.DELETE,
})
