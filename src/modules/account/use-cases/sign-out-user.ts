import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ACCOUNT } from "~/src/modules/account/account.constants"

export const signOutUser = createServerFn({ method: "POST" })
  .middleware([authorized()])
  .handler(({ context }) => auth.api.signOut({ headers: context.requestHeaders }))

export const signOutUserMutation = mutationOptions({
  mutationFn: () => signOutUser(),
  mutationKey: ACCOUNT.MUTATION_KEYS.SIGN_OUT,
})
