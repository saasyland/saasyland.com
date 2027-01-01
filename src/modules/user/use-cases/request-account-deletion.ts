import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

export const requestAccountDeletionMutation = mutationOptions({
  mutationFn: (data: User["requestAccountDeletion"]) => authClient.deleteUser(data),
  mutationKey: USER.MUTATION_KEYS.REQUEST_ACCOUNT_DELETION,
})
