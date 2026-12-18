import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, count, eq, gte, inArray, isNull, lt, or } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { countWhere } from "~/src/integrations/drizzle-orm/drizzle.aggregates"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_ORDER_STATUS, POLAR_SUBSCRIPTION_STATUS } from "~/src/integrations/polar/polar.constants"

import { timeSeries } from "~/src/modules/_core/utils/time-series"
import { ORDER_QUERY_KEYS, REVENUE_ORDER_STATUSES } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { subscription } from "~/src/modules/subscription/subscription.schema"

const totalOf = <TRow>({ pick, rows }: { readonly pick: (row: TRow) => number; readonly rows: readonly TRow[] }): number =>
  rows.reduce((total, row) => total + pick(row), 0)

export const getChurn = createServerFn({ method: "GET" })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: Order["getChurn"]) => orderZodSchemas.getChurn.parse(input))
  .handler(async ({ data }) => {
    const { since } = timeSeries({ now: new Date(), range: data.range })
    const startedBefore = lt(subscription.startedAt, since)
    const endedSince = gte(subscription.endedAt, since)
    const runningAtStart = and(startedBefore, or(isNull(subscription.endedAt), endedSince))
    const cancelling = and(eq(subscription.status, POLAR_SUBSCRIPTION_STATUS.ACTIVE), eq(subscription.cancelAtPeriodEnd, true))
    const placedOrders = and(gte(order.placedAt, since), inArray(order.status, REVENUE_ORDER_STATUSES))
    const subscriptionCounts = db
      .select({
        activeAtStart: countWhere(runningAtStart),
        cancelling: countWhere(cancelling),
        churned: countWhere(and(startedBefore, endedSince)),
      })
      .from(subscription)
    const orderCounts = db
      .select({ orders: count(), refunded: countWhere(eq(order.status, POLAR_ORDER_STATUS.REFUNDED)) })
      .from(order)
      .where(placedOrders)
    const [subscriptions, orders] = await db.batch([subscriptionCounts, orderCounts])

    return {
      activeAtStart: totalOf({ pick: (row) => row.activeAtStart, rows: subscriptions }),
      cancelling: totalOf({ pick: (row) => row.cancelling, rows: subscriptions }),
      churned: totalOf({ pick: (row) => row.churned, rows: subscriptions }),
      orders: totalOf({ pick: (row) => row.orders, rows: orders }),
      refunded: totalOf({ pick: (row) => row.refunded, rows: orders }),
    }
  })

export const churnQuery = (input: Order["getChurn"] = {}) =>
  queryOptions({
    queryFn: () => getChurn({ data: input }),
    queryKey: [...ORDER_QUERY_KEYS.CHURN, orderZodSchemas.getChurn.parse(input)],
  })
