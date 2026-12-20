import type { JSX } from "react"

import { TRAFFIC_FIGURES } from "~/src/data/admin-analytics"

import { Card } from "~/src/presentation/components/shadcn/card"

import { AnalyticsFigurePending } from "~/src/presentation/components/custom/admin/analytics/analytics-figure-pending"
import { AnalyticsHeadingPending } from "~/src/presentation/components/custom/admin/analytics/analytics-heading-pending"
import { TimeSeriesChartPending } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart-pending"

export const TrafficOverviewPending = (): JSX.Element => (
  <Card className="flex flex-col gap-5 p-5">
    <AnalyticsHeadingPending />
    <div className="grid grid-cols-2 gap-4">
      {TRAFFIC_FIGURES.map((figure) => (
        <AnalyticsFigurePending key={figure} />
      ))}
    </div>
    <TimeSeriesChartPending />
  </Card>
)
