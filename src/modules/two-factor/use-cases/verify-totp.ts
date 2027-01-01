import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"
import type { TwoFactor } from "~/src/modules/two-factor/two-factor.types"

export const verifyTotpMutation = mutationOptions({
  mutationFn: (data: TwoFactor["verifyTotp"]) => authClient.twoFactor.verifyTotp(data),
  mutationKey: TWO_FACTOR.MUTATION_KEYS.VERIFY_TOTP,
})
