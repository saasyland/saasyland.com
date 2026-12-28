import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"
import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"

export const changePassword = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_PASSWORD }), authorized()])
  .validator((input: Account["changePassword"]) => accountZodSchemas.changePassword.parse(input))
  .handler(async ({ context, data }) => {
    await auth.api.changePassword({
      body: {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
        revokeOtherSessions: true,
      },
      headers: context.requestHeaders,
    })
  })

export const changePasswordMutation = mutationOptions({
  mutationFn: (data: Account["changePassword"]) => changePassword({ data }),
  mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_PASSWORD,
})
