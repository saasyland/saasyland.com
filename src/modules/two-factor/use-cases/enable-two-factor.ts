import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import type { Account } from "~/src/modules/account/account.types"
import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"

export const enableTwoFactorMutation = mutationOptions({
  mutationFn: (data: Account["passwordInput"]) => authClient.twoFactor.enable(data),
  mutationKey: TWO_FACTOR.MUTATION_KEYS.ENABLE,
})
