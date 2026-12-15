import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, count, eq, gte, inArray } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { countWhere } from "~/src/integrations/drizzle-orm/drizzle.aggregates"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { timeSeries } from "~/src/modules/_core/utils/time-series"
import { license } from "~/src/modules/license/license.schema"
import { ORDER_QUERY_KEYS, REVENUE_ORDER_STATUSES } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { user } from "~/src/modules/user/user.schema"

const totalOf = <TRow>(rows: readonly TRow[], pick: (row: TRow) => number): number => rows.reduce((total, row) => total + pick(row), 0)

export const getSalesFunnel = createServerFn({ method: "GET" })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: Order["getSalesFunnel"]) => orderZodSchemas.getSalesFunnel.parse(input))
  .handler(async ({ data }) => {
    const { since } = timeSeries(data.range, new Date())
    const placedOrders = and(gte(order.placedAt, since), inArray(order.status, REVENUE_ORDER_STATUSES))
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
      accounts: totalOf(accounts, (row) => row.accounts),
      activated: totalOf(licenses, (row) => row.activated),
      generated: totalOf(licenses, (row) => row.generated),
      orders: totalOf(orders, (row) => row.orders),
      verified: totalOf(accounts, (row) => row.verified),
    }
  })

export const salesFunnelQuery = (input: Order["getSalesFunnel"] = {}) =>
  queryOptions({
    queryFn: ({ signal }) => getSalesFunnel({ data: input, signal }),
    queryKey: [...ORDER_QUERY_KEYS.SALES_FUNNEL, orderZodSchemas.getSalesFunnel.parse(input)],
  })
