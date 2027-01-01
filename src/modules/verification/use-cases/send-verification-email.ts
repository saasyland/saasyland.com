import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import type { Verification } from "~/src/modules/verification/verification.types"

export const sendVerificationEmailMutation = mutationOptions({
  mutationFn: (data: Verification["sendVerificationEmail"]) => authClient.sendVerificationEmail(data),
  mutationKey: VERIFICATION.MUTATION_KEYS.SEND_EMAIL,
})
