import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import type { Verification } from "~/src/modules/verification/verification.types"

export const requestPasswordResetMutation = mutationOptions({
  mutationFn: (data: Verification["requestPasswordReset"]) => authClient.requestPasswordReset(data),
  mutationKey: VERIFICATION.MUTATION_KEYS.REQUEST_PASSWORD_RESET,
})
