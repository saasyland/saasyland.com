import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { isPolarStatus } from "~/src/integrations/polar/polar.errors"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import {
  LICENSE_KEY_REPLACEMENT_LOCK,
  LICENSE_KEY_REPLACEMENT_RATE_LIMIT_KIND,
  LICENSE_MUTATION_KEYS,
} from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { hasIssuedKey } from "~/src/modules/license/license.summary"
import type { License } from "~/src/modules/license/license.types"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { holdLock } from "~/src/modules/rate-limit/rate-limit.lock"
import type { User } from "~/src/modules/user/user.types"

import { attemptExpected } from "~/src/lib/errors/result"

interface Replacement {
  readonly polarLicenseKeyId: NonNullable<License["select"]["polarLicenseKeyId"]>
  readonly replacedKey: string | null
  readonly userId: User["select"]["id"]
}

const rotateKey = async ({ polarLicenseKeyId, replacedKey, userId }: Replacement): Promise<string> => {
  const latest = await getLicense(userId)

  if (latest?.polarLicenseKeyId !== polarLicenseKeyId) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  if (latest.key && latest.key !== replacedKey) {
    return latest.key
  }

  const rotated = await attemptExpected({
    expected: [{ matches: (error) => isPolarStatus(error, HTTP_STATUS.BAD_REQUEST), reason: ERROR_CODES.CONFLICT }],
    run: () => polar.licenseKeys.rotate(polarLicenseKeyId),
  })

  if (rotated.ok) {
    const { key } = rotated.value
    await db
      .update(license)
      .set({ key })
      .where(and(eq(license.userId, userId), eq(license.polarLicenseKeyId, polarLicenseKeyId)))
    await recordRequestAuditEvent({ action: AUDIT_LOG_ACTION.REPLACE_LICENSE_KEY, actorId: userId, targetId: userId })

    return key
  }

  throw new AppError(rotated.reason)
}

export const replaceLicenseKey = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: LICENSE_KEY_REPLACEMENT_RATE_LIMIT_KIND }), authorized()])
  .handler(async ({ context: { auth } }) => {
    if (!auth.user.emailVerified) {
      throw new AppError(ERROR_CODES.FORBIDDEN)
    }

    const current = await getLicense(auth.user.id)

    if (!hasIssuedKey(current)) {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    const replacement = { polarLicenseKeyId: current.polarLicenseKeyId, replacedKey: current.key, userId: auth.user.id }
    const replaced = await holdLock({
      id: replacement.polarLicenseKeyId,
      lock: LICENSE_KEY_REPLACEMENT_LOCK,
      run: () => rotateKey(replacement),
    })

    if (replaced.ok) {
      return { key: replaced.value }
    }

    throw replaced.error
  })

export const replaceLicenseKeyMutation = mutationOptions({
  mutationFn: () => replaceLicenseKey(),
  mutationKey: LICENSE_MUTATION_KEYS.REPLACE_KEY,
})
