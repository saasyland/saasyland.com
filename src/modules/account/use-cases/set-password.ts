import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { HTTP } from "~/src/modules/_core/constants/http"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"
import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { sendPasswordChangedEmail } from "~/src/modules/account/use-cases/send-password-changed-email"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"
import { endOtherSessions } from "~/src/modules/session/use-cases/end-other-sessions"

export const setPassword = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: ACCOUNT.MUTATION_KEYS.SET_PASSWORD }), signedIn])
  .validator((input: Account["setPassword"]) => accountZodSchemas.setPassword.parse(input))
  .handler(async ({ context, data }) => {
    await auth.api.setPassword({ body: data, headers: context.requestHeaders })
    await endOtherSessions(context.auth.session)
    await sendPasswordChangedEmail({ user: context.auth.user })

    return { status: true }
  })

export const setPasswordMutation = mutationOptions({
  mutationFn: (data: Account["setPassword"]) => setPassword({ data }),
  mutationKey: ACCOUNT.MUTATION_KEYS.SET_PASSWORD,
})
