import { env } from "cloudflare:workers"

import { errors } from "@polar-sh/sdk/2026-10"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

import { attemptExpected } from "~/src/lib/errors/result"

export const deactivateLicense = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: LICENSE.MUTATION_KEYS.DEACTIVATE }), signedIn])
  .validator((input: License["deactivateLicense"]) => licenseZodSchemas.deactivateLicense.parse(input))
  .handler(async ({ context, data: { activationId } }) => {
    const [row] = await db.select({ key: license.key }).from(license).where(eq(license.userId, context.auth.user.id)).limit(1)

    const key = row?.key
    if (!key) {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    const deactivated = await attemptExpected({
      expected: [{ matches: (error) => error instanceof errors.ResourceNotFound, reason: ERROR_CODES.NOT_FOUND.code }],
      run: () => polar.licenseKeys.deactivate({ activation_id: activationId, key, organization_id: env.POLAR_ORGANIZATION_ID }),
    })

    if (deactivated.ok) {
      return { deactivated: true }
    }

    throw new AppError(ERROR_CODES[deactivated.reason])
  })

export const deactivateLicenseMutation = mutationOptions({
  mutationFn: (data: License["deactivateLicense"]) => deactivateLicense({ data }),
  mutationKey: LICENSE.MUTATION_KEYS.DEACTIVATE,
})
