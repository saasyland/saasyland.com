import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"

export const unlinkAccountMutation = mutationOptions({
  mutationFn: (data: Account["unlinkAccount"]) => authClient.unlinkAccount(data),
  mutationKey: ACCOUNT.MUTATION_KEYS.UNLINK,
})
