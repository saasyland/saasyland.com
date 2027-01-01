import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { ACCOUNT } from "~/src/modules/account/account.constants"

export const signOutUserMutation = mutationOptions({
  mutationFn: () => authClient.signOut(),
  mutationKey: ACCOUNT.MUTATION_KEYS.SIGN_OUT,
})
