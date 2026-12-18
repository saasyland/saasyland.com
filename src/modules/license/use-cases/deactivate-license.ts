import { env } from "cloudflare:workers"

import { errors } from "@polar-sh/sdk/2026-10"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { LICENSE_MUTATION_KEYS } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"

export const deactivateLicense = createServerFn({ method: "POST" })
  .middleware([authorized(), withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: "deactivate-license" })])
  .validator((input: License["deactivateLicense"]) => licenseZodSchemas.deactivateLicense.parse(input))
  .handler(async ({ context, data: { activationId } }) => {
    const [row] = await db.select({ key: license.key }).from(license).where(eq(license.userId, context.auth.user.id)).limit(1)

    if (row === undefined || row.key === null || row.key.length === 0) {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    try {
      await polar.licenseKeys.deactivate({ activation_id: activationId, key: row.key, organization_id: env.POLAR_ORGANIZATION_ID })
    } catch (error) {
      if (error instanceof errors.ResourceNotFound) {
        throw new AppError(ERROR_CODES.NOT_FOUND)
      }

      throw error
    }

    return { deactivated: true }
  })

export const deactivateLicenseMutation = mutationOptions({
  mutationFn: (data: License["deactivateLicense"]) => deactivateLicense({ data }),
  mutationKey: LICENSE_MUTATION_KEYS.DEACTIVATE,
})
