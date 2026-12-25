import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"

import { SESSION_MUTATION_KEYS } from "~/src/modules/session/session.constants"
import { endOtherSessions } from "~/src/modules/session/use-cases/end-other-sessions"

export const revokeOtherSessions = createServerFn({ method: "POST" })
  .middleware([authorized()])
  .handler(async ({ context }) => {
    await endOtherSessions(context.auth.session)

    return { status: true }
  })

export const revokeOtherSessionsMutation = mutationOptions({
  mutationFn: () => revokeOtherSessions(),
  mutationKey: SESSION_MUTATION_KEYS.REVOKE_OTHER,
})
