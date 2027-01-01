import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

export const updatePreferencesMutation = mutationOptions({
  mutationFn: (data: User["updatePreferences"]) => authClient.updateUser(data),
  mutationKey: USER.MUTATION_KEYS.UPDATE_PREFERENCES,
})
