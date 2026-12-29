import type { QueryClient } from "@tanstack/react-query"

import { trafficQuery } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"
import type { AnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.types"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { pointsOf, timeSeries } from "~/src/modules/_core/utils/time-series"
import type { Order } from "~/src/modules/order/order.types"
import { buyerRetentionQuery } from "~/src/modules/order/use-cases/get-buyer-retention"
import { churnQuery } from "~/src/modules/order/use-cases/get-churn"
import { salesFunnelQuery } from "~/src/modules/order/use-cases/get-sales-funnel"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"

import { ROUTES } from "~/src/routes"

export const analyticsTraffic = ({
  range = TIME_SERIES.RANGE.LAST_30_DAYS,
  views = 1234,
}: { readonly range?: TimeSeries["range"]; readonly views?: number } = {}): AnalyticsEngine["traffic"] => {
  const series = timeSeries({ now: fixtureDate, range })

  return {
    bucket: series.bucket,
    countries: [
      { country: "PL", id: "PL", visits: 300 },
      { country: "XX", id: "XX", visits: 36 },
    ],
    outcome: READ_OUTCOME.READY,
    pages: [
      { id: "/", page: "/", views: 800 },
      { id: ROUTES.DOCS.INDEX, page: ROUTES.DOCS.INDEX, views: 434 },
    ],
    points: pointsOf({
      series,
      values: new Map(series.starts.slice(-1).map((start) => [start, views])),
    }),
    sources: [
      { campaign: "launch", id: "newsletter launch", source: "newsletter", visits: 200 },
      { campaign: "", id: " ", source: "", visits: 76 },
    ],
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
  timeSeries({ now: fixtureDate, range: TIME_SERIES.RANGE.LAST_12_MONTHS })
    .starts.toReversed()
    .map((month, index) => ({
      activated: index === 0 ? 3 : 0,
      active: index === 0 ? 4 : 0,
      buyers: index === 0 ? 4 : 0,
      generated: index === 0 ? 2 : 0,
      id: month,
      month,
    }))

export const seedAnalyticsQueries = (queryClient: QueryClient): void => {
  for (const range of ANALYTICS.RANGES) {
    queryClient.setQueryData(trafficQuery({ range }).queryKey, analyticsTraffic({ range }))
    queryClient.setQueryData(salesFunnelQuery({ range }).queryKey, analyticsSalesFunnel())
    queryClient.setQueryData(churnQuery({ range }).queryKey, analyticsChurn())
  }

  queryClient.setQueryData(buyerRetentionQuery.queryKey, { rows: analyticsRetention() })
}
