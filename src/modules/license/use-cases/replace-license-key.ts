import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { isPolarStatus } from "~/src/integrations/polar/polar.errors"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { hasIssuedKey } from "~/src/modules/license/license.utils"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"
import { holdLock } from "~/src/modules/rate-limit/rate-limit.server"
import type { User } from "~/src/modules/user/user.types"

import { attemptExpected } from "~/src/lib/errors/result"

const rotateKey = async ({
  polarLicenseKeyId,
  replacedKey,
  userId,
}: {
  readonly polarLicenseKeyId: NonNullable<License["select"]["polarLicenseKeyId"]>
  readonly replacedKey: string | null
  readonly userId: User["select"]["id"]
}): Promise<string> => {
  const latest = await getLicense(userId)

  if (latest?.polarLicenseKeyId !== polarLicenseKeyId) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  if (latest.key && latest.key !== replacedKey) {
    return latest.key
  }

  const rotated = await attemptExpected({
    expected: [{ matches: (error) => isPolarStatus(error, HTTP.STATUS.BAD_REQUEST), reason: ERROR_CODES.CONFLICT.code }],
    run: () => polar.licenseKeys.rotate(polarLicenseKeyId),
  })

  if (rotated.ok) {
    const { key } = rotated.value
    await db
      .update(license)
      .set({ key })
      .where(and(eq(license.userId, userId), eq(license.polarLicenseKeyId, polarLicenseKeyId)))
    await recordRequestAuditEvent({ action: AUDIT_LOG.ACTION.REPLACE_LICENSE_KEY, actorId: userId, targetId: userId })

    return key
  }

  throw new AppError(ERROR_CODES[rotated.reason])
}

export const replaceLicenseKey = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: LICENSE.MUTATION_KEYS.REPLACE_KEY }), signedIn])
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
      lock: LICENSE.KEY.REPLACEMENT_LOCK,
      run: () => rotateKey(replacement),
    })

    if (replaced.ok) {
      return { key: replaced.value }
    }

    throw replaced.error
  })

export const replaceLicenseKeyMutation = mutationOptions({
  mutationFn: () => replaceLicenseKey(),
  mutationKey: LICENSE.MUTATION_KEYS.REPLACE_KEY,
})
