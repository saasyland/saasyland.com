import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { settleQueries } from "~/src/integrations/tanstack-query/query.settle"

import { USER_MUTATION_KEYS } from "~/src/modules/user/user.constants"

export const stopImpersonatingUser = createServerFn({ method: "POST" })
  .middleware([authorized()])
  .handler(async ({ context }) => {
    await auth.api.stopImpersonating({ headers: context.requestHeaders })

    const { id, name } = context.auth.user

    return { id, name }
  })

export const stopImpersonatingUserMutation = mutationOptions({
  mutationFn: async (_variables: void, { client }) => {
    await settleQueries(client)

    return stopImpersonatingUser()
  },

  mutationKey: USER_MUTATION_KEYS.STOP_IMPERSONATING,
})
