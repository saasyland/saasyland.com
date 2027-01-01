import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"

export const changePasswordMutation = mutationOptions({
  mutationFn: (data: Account["changePassword"]) => authClient.changePassword({ ...data, revokeOtherSessions: true }),
  mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_PASSWORD,
})
