import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SESSION } from "~/src/modules/session/session.constants"
import { endOtherSessions } from "~/src/modules/session/use-cases/end-other-sessions"

export const revokeOtherSessions = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([signedIn])
  .handler(async ({ context }) => {
    await endOtherSessions(context.auth.session)

    return { status: true }
  })

export const revokeOtherSessionsMutation = mutationOptions({
  mutationFn: () => revokeOtherSessions(),
  mutationKey: SESSION.MUTATION_KEYS.REVOKE_OTHER,
})
