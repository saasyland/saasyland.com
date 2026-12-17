import type { QueryClient } from "@tanstack/react-query"

import { ANALYTICS_STATUS } from "~/src/integrations/cloudflare/analytics-engine.constants"

import { TIME_BUCKET, TIME_RANGE, type TimeRange } from "~/src/modules/_core/constants/time-series"
import { bucketKey, pointsOf, timeSeries } from "~/src/modules/_core/utils/time-series"
import type { Order } from "~/src/modules/order/order.types"
import { buyerRetentionQuery } from "~/src/modules/order/use-cases/get-buyer-retention"
import { churnQuery } from "~/src/modules/order/use-cases/get-churn"
import { salesFunnelQuery } from "~/src/modules/order/use-cases/get-sales-funnel"

import { ANALYTICS_RANGES } from "~/src/data/admin-analytics"

import { type Traffic, trafficQuery } from "~/src/lib/analytics"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixture-date"

export const analyticsTraffic = (range: TimeRange = TIME_RANGE.LAST_30_DAYS, views = 1234): Traffic => {
  const series = timeSeries(range, fixtureDate)

  return {
    bucket: series.bucket,
    countries: [
      { country: "PL", id: "PL", visits: 300 },
      { country: "XX", id: "XX", visits: 36 },
    ],
    pages: [
      { id: "/", page: "/", views: 800 },
      { id: "/docs", page: "/docs", views: 434 },
    ],
    points: pointsOf(series, new Map(series.starts.slice(-1).map((start) => [bucketKey(start, series.bucket), views]))),
    sources: [
      { campaign: "launch", id: "newsletter launch", source: "newsletter", visits: 200 },
      { campaign: "", id: " ", source: "", visits: 76 },
    ],
    status: ANALYTICS_STATUS.READY,
    totals: { checkouts: 9, signUps: 21, views, visits: 456 },
  }
}

export const analyticsSalesFunnel = (overrides: Partial<Order["salesFunnel"]> = {}): Order["salesFunnel"] => ({
  accounts: 14,
  activated: 4,
  generated: 3,
  orders: 6,
  verified: 12,
  ...overrides,
})

export const analyticsChurn = (overrides: Partial<Order["churn"]> = {}): Order["churn"] => ({
  activeAtStart: 8,
  cancelling: 2,
  churned: 1,
  orders: 6,
  refunded: 0,
  ...overrides,
})

export const analyticsRetention = (): Order["retentionRow"][] =>
  timeSeries(TIME_RANGE.LAST_12_MONTHS, fixtureDate)
    .starts.toReversed()
    .map((month, index) => ({
      activated: index === 0 ? 3 : 0,
      active: index === 0 ? 4 : 0,
      buyers: index === 0 ? 4 : 0,
      generated: index === 0 ? 2 : 0,
      id: bucketKey(month, TIME_BUCKET.MONTH),
      month,
    }))

export const seedAnalyticsQueries = (queryClient: QueryClient): void => {
  for (const range of ANALYTICS_RANGES) {
    queryClient.setQueryData(trafficQuery({ range }).queryKey, analyticsTraffic(range))
    queryClient.setQueryData(salesFunnelQuery({ range }).queryKey, analyticsSalesFunnel())
    queryClient.setQueryData(churnQuery({ range }).queryKey, analyticsChurn())
  }

  queryClient.setQueryData(buyerRetentionQuery.queryKey, { rows: analyticsRetention() })
}
