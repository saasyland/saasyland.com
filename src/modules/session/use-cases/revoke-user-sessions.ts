import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { SESSION } from "~/src/modules/session/session.constants"
import type { User } from "~/src/modules/user/user.types"

export const revokeUserSessionsMutation = mutationOptions({
  mutationFn: (data: User["userIdInput"]) => authClient.admin.revokeUserSessions(data),
  mutationKey: SESSION.MUTATION_KEYS.REVOKE_USER_SESSIONS,
})
