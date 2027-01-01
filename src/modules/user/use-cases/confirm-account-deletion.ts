import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

export const confirmAccountDeletionMutation = mutationOptions({
  mutationFn: (data: User["confirmAccountDeletion"]) => authClient.deleteUser(data),
  mutationKey: USER.MUTATION_KEYS.CONFIRM_ACCOUNT_DELETION,
})
