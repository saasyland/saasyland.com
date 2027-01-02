import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { LICENSE } from "~/src/modules/license/license.constants"
import { getActiveLicenseHolder } from "~/src/modules/license/use-cases/get-license-holder"
import { revokeLicense } from "~/src/modules/license/use-cases/revoke-license"
import { sendLicenseRevocationEmail } from "~/src/modules/license/use-cases/send-license-revocation-email"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const revokeUserLicense = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([
    withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: LICENSE.MUTATION_KEYS.REVOKE }),
    authorized({ license: ["revoke"] }),
  ])
  .validator((input: User["userIdInput"]) => userZodSchemas.userIdInput.parse(input))
  .handler(async ({ context: { auth }, data: { userId } }) => {
    const holder = await getActiveLicenseHolder(userId)

    if (holder.license.polarLicenseKeyId) {
      await polar.licenseKeys.update(holder.license.polarLicenseKeyId, { status: POLAR.LICENSE_KEY_STATUS.REVOKED })
    }

    await revokeLicense({ polarOrderId: holder.license.polarOrderId, status: LICENSE.STATUS.REVOKED, userId })
    await sendLicenseRevocationEmail({
      polarOrderId: holder.license.polarOrderId,
      recipient: holder.recipient,
      status: LICENSE.STATUS.REVOKED,
    })
    await recordRequestAuditEvent({ action: AUDIT_LOG.ACTION.REVOKE_LICENSE, actorId: auth.user.id, targetId: userId })

    return { email: holder.recipient.email }
  })

export const revokeUserLicenseMutation = mutationOptions({
  mutationFn: (data: User["userIdInput"]) => revokeUserLicense({ data }),
  mutationKey: LICENSE.MUTATION_KEYS.REVOKE,
})
