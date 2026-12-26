import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { v7 } from "uuid"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"

import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { LICENSE_MUTATION_KEYS, LICENSE_STAFF_RATE_LIMIT_KIND } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { getActiveLicenseHolder } from "~/src/modules/license/use-cases/get-license-holder"
import { sendPurchaseConfirmationEmail } from "~/src/modules/license/use-cases/send-purchase-confirmation-email"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"

export const resendPurchaseConfirmation = createServerFn({ method: "POST" })
  .middleware([
    withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: LICENSE_STAFF_RATE_LIMIT_KIND.RESEND_CONFIRMATION }),
    authorized({ license: ["resend"] }),
  ])
  .validator((input: License["resendPurchaseConfirmation"]) => licenseZodSchemas.resendPurchaseConfirmation.parse(input))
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
    await recordRequestAuditEvent({ action: AUDIT_LOG_ACTION.RESEND_PURCHASE_CONFIRMATION, actorId: auth.user.id, targetId: userId })

    return { email: holder.recipient.email }
  })

export const resendPurchaseConfirmationMutation = mutationOptions({
  mutationFn: (data: License["resendPurchaseConfirmation"]) => resendPurchaseConfirmation({ data }),
  mutationKey: LICENSE_MUTATION_KEYS.RESEND_CONFIRMATION,
})
