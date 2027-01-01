import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"
import { settleQueries } from "~/src/integrations/tanstack-query/query.settle"

import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

export const stopImpersonatingUserMutation = mutationOptions({
  mutationFn: async (_impersonated: Pick<User["select"], "id" | "name">, { client }) => {
    await settleQueries(client)

    return authClient.admin.stopImpersonating()
  },

  mutationKey: USER.MUTATION_KEYS.STOP_IMPERSONATING,
})
