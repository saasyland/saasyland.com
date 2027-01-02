import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { count, eq, gte, isNotNull } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { countWhere } from "~/src/integrations/drizzle-orm/drizzle.aggregates"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { bucketOf } from "~/src/integrations/drizzle-orm/drizzle.time-series"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { timeSeries } from "~/src/modules/_core/utils/time-series"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { ORDER } from "~/src/modules/order/order.constants"

export const getBuyerRetention = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ order: ["read"] })])
  .handler(async () => {
    const series = timeSeries({ now: new Date(), range: TIME_SERIES.RANGE.LAST_12_MONTHS })
    const month = bucketOf({ bucket: series.bucket, column: license.purchaseCreatedAt })
    const groups = await db
      .select({
        activated: countWhere(isNotNull(license.activatedAt)),
        active: countWhere(eq(license.status, LICENSE.STATUS.ACTIVE)),
        buyers: count(),
        generated: countWhere(isNotNull(license.deliveredAt)),
        month,
      })
      .from(license)
      .where(gte(license.purchaseCreatedAt, series.since))
      .groupBy(month)
    const byMonth = new Map(groups.map((group) => [group.month, group]))

    return {
      rows: series.starts.toReversed().map((start) => {
        const group = byMonth.get(start)

        return {
          activated: group?.activated ?? 0,
          active: group?.active ?? 0,
          buyers: group?.buyers ?? 0,
          generated: group?.generated ?? 0,
          id: start,
          month: start,
        }
      }),
    }
  })

export const buyerRetentionQuery = queryOptions({ queryFn: () => getBuyerRetention(), queryKey: ORDER.QUERY_KEYS.BUYER_RETENTION })
