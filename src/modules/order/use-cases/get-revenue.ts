import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Currency } from "~/src/modules/_core/types/currency"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { pointsOf, previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { timeSeriesZodSchemas } from "~/src/modules/_core/zod/time-series"
import { ORDER } from "~/src/modules/order/order.constants"
import { revenueRows } from "~/src/modules/order/order.server"
import type { Order } from "~/src/modules/order/order.types"

import { firstDifference } from "~/src/lib/collections/sort-order"
import { totalOf } from "~/src/lib/collections/total"
import { isoDate } from "~/src/lib/time/iso-date"

const netByBucket = (rows: readonly Order["revenueRow"][]): Map<string, number> =>
  new Map(
    [...Map.groupBy(rows, ({ bucket }) => bucket)].map(([bucket, bucketRows]) => [
      bucket,
      totalOf({ rows: bucketRows, value: ({ net }) => net }),
    ]),
  )

const netPoints = ({
  currency,
  rows,
  series,
}: {
  readonly currency: Currency["code"]
  readonly rows: readonly Order["revenueRow"][]
  readonly series: TimeSeries["series"]
}) =>
  pointsOf({ series, values: netByBucket(rows) }).map(({ start, value }) => ({
    start,
    value: fromMinorUnits({ currency, minorUnits: value }),
  }))

const revenueIn = ({
  currency,
  rows,
  series: { current, previous },
}: {
  readonly currency: Currency["code"]
  readonly rows: readonly Order["revenueRow"][]
  readonly series: {
    readonly current: TimeSeries["series"]
    readonly previous: TimeSeries["series"]
  }
}) => {
  const since = isoDate(current.since)
  const currentRows = rows.filter(({ bucket }) => bucket >= since)
  const previousRows = rows.filter(({ bucket }) => bucket < since)

  return {
    currency,
    gross: fromMinorUnits({ currency, minorUnits: totalOf({ rows: currentRows, value: ({ total }) => total }) }),
    net: fromMinorUnits({ currency, minorUnits: totalOf({ rows: currentRows, value: ({ net }) => net }) }),
    orders: totalOf({ rows: currentRows, value: ({ orders }) => orders }),
    points: netPoints({ currency, rows: currentRows, series: current }),
    previous: {
      net: fromMinorUnits({ currency, minorUnits: totalOf({ rows: previousRows, value: ({ net }) => net }) }),
      orders: totalOf({ rows: previousRows, value: ({ orders }) => orders }),
      points: netPoints({ currency, rows: previousRows, series: previous }),
    },
    refunded: fromMinorUnits({ currency, minorUnits: totalOf({ rows: currentRows, value: ({ refunded }) => refunded }) }),
  }
}

export const getRevenue = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: Order["getRevenue"]) => timeSeriesZodSchemas.period.parse(input))
  .handler(async ({ data }) => {
    const now = new Date()
    const series = { current: timeSeries({ now, range: data.period }), previous: previousTimeSeries({ now, range: data.period }) }
    const rows = await revenueRows({ ...series.previous, bucket: series.current.bucket })

    const currencies = [...Map.groupBy(rows, ({ currency }) => fieldsZodSchemas.currencyCode.parse(currency))]
      .map(([currency, currencyRows]) => revenueIn({ currency, rows: currencyRows, series }))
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
  queryOptions({
    queryFn: () => getRevenue({ data: input }),
    queryKey: [...ORDER.QUERY_KEYS.REVENUE, timeSeriesZodSchemas.period.parse(input)],
  })
