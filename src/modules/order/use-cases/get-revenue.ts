import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, count, gte, inArray, sum } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { bucketOf } from "~/src/integrations/drizzle-orm/drizzle.time-series"

import { type CurrencyCode } from "~/src/modules/_core/constants/currency"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { type TimeSeries, bucketKey, pointsOf, previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { currencyCodeField } from "~/src/modules/_core/utils/zod-fields"
import { ORDER_QUERY_KEYS, REVENUE_ORDER_STATUSES } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"

import { firstDifference } from "~/src/lib/sort-order"

interface RevenueRow {
  readonly bucket: string
  readonly currency: string
  readonly orders: number
  readonly refunded: number
  readonly total: number
}

interface RevenueSeries {
  readonly current: TimeSeries
  readonly previous: TimeSeries
}

const totalOf = (rows: readonly RevenueRow[], pick: (row: RevenueRow) => number): number =>
  rows.reduce((total, row) => total + pick(row), 0)

const netOf = ({ refunded, total }: RevenueRow): number => total - refunded

const netByBucket = (rows: readonly RevenueRow[]): Map<string, number> =>
  new Map([...Map.groupBy(rows, ({ bucket }) => bucket)].map(([bucket, bucketRows]) => [bucket, totalOf(bucketRows, netOf)]))

const netPoints = (currency: CurrencyCode, rows: readonly RevenueRow[], series: TimeSeries) =>
  pointsOf(series, netByBucket(rows)).map(({ start, value }) => ({ start, value: fromMinorUnits(value, currency) }))

const revenueIn = (currency: CurrencyCode, rows: readonly RevenueRow[], { current, previous }: RevenueSeries) => {
  const since = bucketKey(current.since, current.bucket)
  const currentRows = rows.filter(({ bucket }) => bucket >= since)
  const previousRows = rows.filter(({ bucket }) => bucket < since)

  return {
    currency,
    gross: fromMinorUnits(
      totalOf(currentRows, ({ total }) => total),
      currency,
    ),
    net: fromMinorUnits(totalOf(currentRows, netOf), currency),
    orders: totalOf(currentRows, ({ orders }) => orders),
    points: netPoints(currency, currentRows, current),
    previous: {
      net: fromMinorUnits(totalOf(previousRows, netOf), currency),
      orders: totalOf(previousRows, ({ orders }) => orders),
      points: netPoints(currency, previousRows, previous),
    },
    refunded: fromMinorUnits(
      totalOf(currentRows, ({ refunded }) => refunded),
      currency,
    ),
  }
}

export const getRevenue = createServerFn({ method: "GET" })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: Order["getRevenue"]) => orderZodSchemas.getRevenue.parse(input))
  .handler(async ({ data }) => {
    const now = new Date()
    const series = { current: timeSeries(data.period, now), previous: previousTimeSeries(data.period, now) }
    const bucket = bucketOf(order.placedAt, series.current.bucket)
    const rows = await db
      .select({
        bucket,
        currency: order.currency,
        orders: count(),
        refunded: sum(order.refundedAmount).mapWith(Number),
        total: sum(order.totalAmount).mapWith(Number),
      })
      .from(order)
      .where(and(inArray(order.status, REVENUE_ORDER_STATUSES), gte(order.placedAt, series.previous.since)))
      .groupBy(bucket, order.currency)

    const currencies = [...Map.groupBy(rows, ({ currency }) => currencyCodeField.parse(currency))]
      .map(([currency, currencyRows]) => revenueIn(currency, currencyRows, series))
      .toSorted((first, second) =>
        firstDifference(
          second.orders - first.orders,
          second.previous.orders - first.previous.orders,
          first.currency.localeCompare(second.currency),
        ),
      )

    return { bucket: series.current.bucket, currencies }
  })

export const revenueQuery = (input: Order["getRevenue"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof getRevenue>>>({
    queryFn: () => getRevenue({ data: input }),
    queryKey: [...ORDER_QUERY_KEYS.REVENUE, orderZodSchemas.getRevenue.parse(input)],
  })
