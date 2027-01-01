import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import type { Verification } from "~/src/modules/verification/verification.types"

export const resetPasswordMutation = mutationOptions({
  mutationFn: ({ password, token }: Verification["resetPassword"]) => authClient.resetPassword({ newPassword: password, token }),
  mutationKey: VERIFICATION.MUTATION_KEYS.RESET_PASSWORD,
})
