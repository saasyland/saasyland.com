import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, count, eq, gte, inArray, isNull, lt, or } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { countWhere } from "~/src/integrations/drizzle-orm/drizzle.aggregates"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { timeSeries } from "~/src/modules/_core/utils/time-series"
import { timeSeriesZodSchemas } from "~/src/modules/_core/zod/time-series"
import { ORDER } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import { subscription } from "~/src/modules/subscription/subscription.schema"

import { totalOf } from "~/src/lib/collections/total"

export const getChurn = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: Order["getChurn"]) => timeSeriesZodSchemas.timeRange.parse(input))
  .handler(async ({ data }) => {
    const { since } = timeSeries({ now: new Date(), range: data.range })
    const startedBefore = lt(subscription.startedAt, since)
    const endedSince = gte(subscription.endedAt, since)
    const runningAtStart = and(startedBefore, or(isNull(subscription.endedAt), endedSince))
    const cancelling = and(eq(subscription.status, POLAR.SUBSCRIPTION_STATUS.ACTIVE), eq(subscription.cancelAtPeriodEnd, true))
    const placedOrders = and(gte(order.placedAt, since), inArray(order.status, ORDER.REVENUE_STATUSES))
    const subscriptionCounts = db
      .select({
        activeAtStart: countWhere(runningAtStart),
        cancelling: countWhere(cancelling),
        churned: countWhere(and(startedBefore, endedSince)),
      })
      .from(subscription)
    const orderCounts = db
      .select({ orders: count(), refunded: countWhere(eq(order.status, POLAR.ORDER_STATUS.REFUNDED)) })
      .from(order)
      .where(placedOrders)
    const [subscriptions, orders] = await db.batch([subscriptionCounts, orderCounts])

    return {
      activeAtStart: totalOf({ rows: subscriptions, value: (row) => row.activeAtStart }),
      cancelling: totalOf({ rows: subscriptions, value: (row) => row.cancelling }),
      churned: totalOf({ rows: subscriptions, value: (row) => row.churned }),
      orders: totalOf({ rows: orders, value: (row) => row.orders }),
      refunded: totalOf({ rows: orders, value: (row) => row.refunded }),
    }
  })

export const churnQuery = (input: Order["getChurn"] = {}) =>
  queryOptions({
    queryFn: () => getChurn({ data: input }),
    queryKey: [...ORDER.QUERY_KEYS.CHURN, timeSeriesZodSchemas.timeRange.parse(input)],
  })
