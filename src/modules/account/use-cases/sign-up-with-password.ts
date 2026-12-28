import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"

import { withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { HTTP } from "~/src/modules/_core/constants/http"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"
import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"

export const signUpWithPassword = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: ACCOUNT.MUTATION_KEYS.SIGN_UP_WITH_PASSWORD })])
  .validator((input: Account["signUpWithPassword"]) => accountZodSchemas.signUpWithPassword.parse(input))
  .handler(async ({ context, data }) => {
    const request = new Request(getRequest().url, {
      body: JSON.stringify(data),
      headers: context.requestHeaders,
      method: HTTP.METHOD.POST,
    })
    const { user } = await auth.api.signUpEmail({ asResponse: false, body: data, headers: context.requestHeaders, request })

    return { user }
  })

export const signUpWithPasswordMutation = mutationOptions({
  mutationFn: (data: Account["signUpWithPassword"]) => signUpWithPassword({ data }),
  mutationKey: ACCOUNT.MUTATION_KEYS.SIGN_UP_WITH_PASSWORD,
})
