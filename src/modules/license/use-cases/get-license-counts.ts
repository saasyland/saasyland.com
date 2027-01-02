import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { count } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"

export const getLicenseCounts = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ analytics: ["read"] })])
  .handler(async () => {
    const groups = await db
      .select({ licenses: count(), status: license.status, tier: license.tier })
      .from(license)
      .groupBy(license.tier, license.status)

    return {
      rows: LICENSE.TIERS.map((tier) => {
        const licenses = new Map(groups.filter((group) => group.tier === tier).map((group) => [group.status, group.licenses]))

        return {
          [LICENSE.STATUS.ACTIVE]: licenses.get(LICENSE.STATUS.ACTIVE) ?? 0,
          [LICENSE.STATUS.REFUNDED]: licenses.get(LICENSE.STATUS.REFUNDED) ?? 0,
          [LICENSE.STATUS.REVOKED]: licenses.get(LICENSE.STATUS.REVOKED) ?? 0,
          id: tier,
          tier,
        }
      }),
    }
  })

export const licenseCountsQuery = queryOptions({ queryFn: () => getLicenseCounts(), queryKey: LICENSE.QUERY_KEYS.COUNTS })
