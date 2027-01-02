import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { v7 } from "uuid"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"

import { HTTP } from "~/src/modules/_core/constants/http"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { LICENSE } from "~/src/modules/license/license.constants"
import { getActiveLicenseHolder } from "~/src/modules/license/use-cases/get-license-holder"
import { sendPurchaseConfirmationEmail } from "~/src/modules/license/use-cases/send-purchase-confirmation-email"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const resendPurchaseConfirmation = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([
    withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: LICENSE.MUTATION_KEYS.RESEND_CONFIRMATION }),
    authorized({ license: ["resend"] }),
  ])
  .validator((input: User["userIdInput"]) => userZodSchemas.userIdInput.parse(input))
  .handler(async ({ context: { auth }, data: { userId } }) => {
    const holder = await getActiveLicenseHolder(userId)

    const order = await polar.orders.get(holder.license.polarOrderId)
    await sendPurchaseConfirmationEmail({
      delivery: v7(),
      order,
      recipient: holder.recipient,
      tier: holder.license.tier,
      withdrawalConsent: Boolean(holder.license.withdrawalConsentAt),
    })
    await recordRequestAuditEvent({ action: AUDIT_LOG.ACTION.RESEND_PURCHASE_CONFIRMATION, actorId: auth.user.id, targetId: userId })

    return { email: holder.recipient.email }
  })

export const resendPurchaseConfirmationMutation = mutationOptions({
  mutationFn: (data: User["userIdInput"]) => resendPurchaseConfirmation({ data }),
  mutationKey: LICENSE.MUTATION_KEYS.RESEND_CONFIRMATION,
})
