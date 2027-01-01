import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

export const setUserPasswordMutation = mutationOptions({
  mutationFn: (data: User["setUserPassword"]) => authClient.admin.setUserPassword(data),
  mutationKey: USER.MUTATION_KEYS.SET_PASSWORD,
})
