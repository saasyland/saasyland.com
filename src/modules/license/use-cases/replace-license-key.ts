import { PolarClientError } from "@polar-sh/sdk"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { LICENSE_KEY_REPLACEMENT_RATE_LIMIT_KIND, LICENSE_MUTATION_KEYS, LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"

const rethrowRefusal = (error: unknown): never => {
  if (error instanceof PolarClientError && error.statusCode === HTTP_STATUS.BAD_REQUEST) {
    throw new AppError(ERROR_CODES.CONFLICT)
  }

  throw error
}

export const replaceLicenseKey = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: LICENSE_KEY_REPLACEMENT_RATE_LIMIT_KIND }), authorized()])
  .handler(async ({ context: { auth } }) => {
    if (!auth.user.emailVerified) {
      throw new AppError(ERROR_CODES.FORBIDDEN)
    }

    const current = await getLicense(auth.user.id)

    if (current?.status !== LICENSE_STATUS.ACTIVE || current.polarLicenseKeyId === null) {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    const { key } = await polar.licenseKeys.rotate(current.polarLicenseKeyId).catch(rethrowRefusal)
    await db
      .update(license)
      .set({ key })
      .where(and(eq(license.userId, auth.user.id), eq(license.polarLicenseKeyId, current.polarLicenseKeyId)))
    await recordRequestAuditEvent({ action: AUDIT_LOG_ACTION.REPLACE_LICENSE_KEY, actorId: auth.user.id, targetId: auth.user.id })

    return { key }
  })

export const replaceLicenseKeyMutation = mutationOptions({
  mutationFn: () => replaceLicenseKey(),
  mutationKey: LICENSE_MUTATION_KEYS.REPLACE_KEY,
})
