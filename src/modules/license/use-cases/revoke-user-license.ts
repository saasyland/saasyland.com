import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_LICENSE_KEY_STATUS } from "~/src/integrations/polar/polar.constants"

import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { LICENSE_MUTATION_KEYS, LICENSE_STAFF_RATE_LIMIT_KIND, LICENSE_STATUS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { getActiveLicenseHolder } from "~/src/modules/license/use-cases/get-license-holder"
import { revokeLicense } from "~/src/modules/license/use-cases/revoke-license"
import { sendLicenseRevocationEmail } from "~/src/modules/license/use-cases/send-license-revocation-email"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"

export const revokeUserLicense = createServerFn({ method: "POST" })
  .middleware([
    withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: LICENSE_STAFF_RATE_LIMIT_KIND.REVOKE }),
    authorized({ license: ["revoke"] }),
  ])
  .validator((input: License["revokeUserLicense"]) => licenseZodSchemas.revokeUserLicense.parse(input))
  .handler(async ({ context: { auth }, data: { userId } }) => {
    const holder = await getActiveLicenseHolder(userId)

    if (holder.license.polarLicenseKeyId) {
      await polar.licenseKeys.update(holder.license.polarLicenseKeyId, { status: POLAR_LICENSE_KEY_STATUS.REVOKED })
    }

    await revokeLicense({ polarOrderId: holder.license.polarOrderId, status: LICENSE_STATUS.REVOKED, userId })
    await sendLicenseRevocationEmail({
      polarOrderId: holder.license.polarOrderId,
      recipient: holder.recipient,
      status: LICENSE_STATUS.REVOKED,
    })
    await recordRequestAuditEvent({ action: AUDIT_LOG_ACTION.REVOKE_LICENSE, actorId: auth.user.id, targetId: userId })

    return { email: holder.recipient.email }
  })

export const revokeUserLicenseMutation = mutationOptions({
  mutationFn: (data: License["revokeUserLicense"]) => revokeUserLicense({ data }),
  mutationKey: LICENSE_MUTATION_KEYS.REVOKE,
})
