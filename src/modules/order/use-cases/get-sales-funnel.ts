import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, count, eq, gte, inArray } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { countWhere } from "~/src/integrations/drizzle-orm/drizzle.aggregates"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { timeSeries } from "~/src/modules/_core/utils/time-series"
import { timeSeriesZodSchemas } from "~/src/modules/_core/zod/time-series"
import { license } from "~/src/modules/license/license.schema"
import { ORDER } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import { user } from "~/src/modules/user/user.schema"

import { totalOf } from "~/src/lib/collections/total"

export const getSalesFunnel = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: Order["getSalesFunnel"]) => timeSeriesZodSchemas.timeRange.parse(input))
  .handler(async ({ data }) => {
    const { since } = timeSeries({ now: new Date(), range: data.range })
    const placedOrders = and(gte(order.placedAt, since), inArray(order.status, ORDER.REVENUE_STATUSES))
    const accountCounts = db
      .select({ accounts: count(), verified: countWhere(eq(user.emailVerified, true)) })
      .from(user)
      .where(gte(user.createdAt, since))
    const orderCounts = db.select({ orders: count() }).from(order).where(placedOrders)
    const licenseCounts = db
      .select({ activated: countWhere(gte(license.activatedAt, since)), generated: countWhere(gte(license.deliveredAt, since)) })
      .from(license)
    const [accounts, orders, licenses] = await db.batch([accountCounts, orderCounts, licenseCounts])

    return {
      accounts: totalOf({ rows: accounts, value: (row) => row.accounts }),
      activated: totalOf({ rows: licenses, value: (row) => row.activated }),
      generated: totalOf({ rows: licenses, value: (row) => row.generated }),
      orders: totalOf({ rows: orders, value: (row) => row.orders }),
      verified: totalOf({ rows: accounts, value: (row) => row.verified }),
    }
  })

export const salesFunnelQuery = (input: Order["getSalesFunnel"] = {}) =>
  queryOptions({
    queryFn: () => getSalesFunnel({ data: input }),
    queryKey: [...ORDER.QUERY_KEYS.SALES_FUNNEL, timeSeriesZodSchemas.timeRange.parse(input)],
  })
