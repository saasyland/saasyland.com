import { mutationOptions } from "@tanstack/react-query"

import { authClient } from "~/src/integrations/better-auth/auth.browser"
import { settleQueries } from "~/src/integrations/tanstack-query/query.settle"

import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

export const impersonateUserMutation = mutationOptions({
  mutationFn: async (data: User["userIdInput"], { client }) => {
    await settleQueries(client)

    return authClient.admin.impersonateUser(data)
  },

  mutationKey: USER.MUTATION_KEYS.IMPERSONATE,
})
