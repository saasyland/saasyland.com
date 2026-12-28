import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"

import { withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { getRequestSession } from "~/src/integrations/better-auth/auth.session"

import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { recordWithdrawal } from "~/src/modules/withdrawal/use-cases/record-withdrawal"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import { matchContract } from "~/src/modules/withdrawal/withdrawal.server"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"
import { withdrawalZodSchemas } from "~/src/modules/withdrawal/withdrawal.zod"

import { trustedRequestOrigin } from "~/src/lib/http/request-origin"

export const submitWithdrawal = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: WITHDRAWAL.MUTATION_KEYS.SUBMIT })])
  .validator((input: Withdrawal["submitWithdrawal"]) => withdrawalZodSchemas.submitWithdrawal.parse(input))
  .handler(async ({ data }) => {
    const request = getRequest()
    const origin = trustedRequestOrigin()
    const session = await getRequestSession(request)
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
