import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"

export const signUpWithPasswordMutation = mutationOptions({
  mutationFn: (data: Account["signUpWithPassword"]) => authClient.signUp.email(data),
  mutationKey: ACCOUNT.MUTATION_KEYS.SIGN_UP_WITH_PASSWORD,
})
