import { API_ENDPOINT } from "@saasyland/stack/api"
import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq, inArray } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import {
  LICENSE_ACTIVATIONS_STALE_MS,
  LICENSE_ACTIVATIONS_TIMEOUT_SECONDS,
  LICENSE_QUERY_KEYS,
} from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { user } from "~/src/modules/user/user.schema"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

const platformSchema = API_ENDPOINT.ACTIVATE.request.shape.body.pick({ platform: true })

const readMachines = async (polarLicenseKeyId: NonNullable<License["select"]["polarLicenseKeyId"]>) => {
  if (polarLicenseKeyId === "") {
    return { outcome: READ_OUTCOME.NONE }
  }

  const machines = await attemptAsync(() => polar.licenseKeys.get(polarLicenseKeyId, { timeout: LICENSE_ACTIVATIONS_TIMEOUT_SECONDS }))

  if (machines.ok) {
    return {
      activations: machines.value.activations
        .map(({ created_at: createdAt, id, label, meta }) => ({
          createdAt: new Date(createdAt),
          id,
          label,
          platform: platformSchema.safeParse(meta).data?.platform,
        }))
        .toSorted((first, second) => first.createdAt.getTime() - second.createdAt.getTime()),
      limit: machines.value.limit_activations,
      outcome: READ_OUTCOME.READY,
    }
  }

  logger.error({ details: { polarLicenseKeyId }, error: machines.error, event: LOG_EVENT.LICENSE.MACHINES })

  return { outcome: READ_OUTCOME.UNAVAILABLE }
}

export const getUserActivations = createServerFn({ method: "GET" })
  .middleware([authorized({ user: ["get"] })])
  .validator((input: License["getUserActivations"]) => licenseZodSchemas.getUserActivations.parse(input))
  .handler(async ({ data: { userIds } }) => {
    const rows = await db
      .select({ polarLicenseKeyId: license.polarLicenseKeyId, userId: user.id })
      .from(license)
      .innerJoin(user, eq(user.id, license.userId))
      .where(inArray(license.userId, userIds))

    const machines = await Promise.all(
      rows.map(async ({ polarLicenseKeyId, userId }) => Object.assign(await readMachines(polarLicenseKeyId ?? ""), { userId })),
    )

    return { machines }
  })

export const userActivationsQuery = (input: License["getUserActivations"]) =>
  queryOptions({
    queryFn: () => getUserActivations({ data: input }),
    queryKey: [...LICENSE_QUERY_KEYS.USER_ACTIVATIONS, input],
    staleTime: LICENSE_ACTIVATIONS_STALE_MS,
  })
