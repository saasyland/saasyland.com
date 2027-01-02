import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { auth } from "~/src/integrations/better-auth/auth.server"

import { HTTP } from "~/src/modules/_core/constants/http"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"
import { recordWithdrawal } from "~/src/modules/withdrawal/use-cases/record-withdrawal"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import { matchContract } from "~/src/modules/withdrawal/withdrawal.server"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"
import { withdrawalZodSchemas } from "~/src/modules/withdrawal/withdrawal.zod"

import { trustedRequestOrigin } from "~/src/lib/http/request-origin"

export const submitWithdrawal = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: WITHDRAWAL.MUTATION_KEYS.SUBMIT })])
  .validator((input: Withdrawal["submitWithdrawal"]) => withdrawalZodSchemas.submitWithdrawal.parse(input))
  .handler(async ({ context, data }) => {
    const origin = trustedRequestOrigin()
    const session = await auth.api.getSession({ headers: context.requestHeaders, query: { disableCookieCache: true } })
    const userId = session?.user.id
    const contract = await matchContract({ claim: { email: data.email, reference: data.reference, userId }, now: new Date() })

    return recordWithdrawal({
      ...data,
      channel: session ? WITHDRAWAL.CHANNEL.ACCOUNT : WITHDRAWAL.CHANNEL.PUBLIC,
      contract,
      origin,
      userId,
    })
  })

export const submitWithdrawalMutation = mutationOptions({
  mutationFn: (data: Withdrawal["submitWithdrawal"]) => submitWithdrawal({ data }),
  mutationKey: WITHDRAWAL.MUTATION_KEYS.SUBMIT,
})
