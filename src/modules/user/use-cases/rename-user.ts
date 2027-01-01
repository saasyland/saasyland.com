import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

export const renameUserMutation = mutationOptions({
  mutationFn: ({ name, userId }: User["renameUser"]) => authClient.admin.updateUser({ data: { name }, userId }),
  mutationKey: USER.MUTATION_KEYS.RENAME,
})
