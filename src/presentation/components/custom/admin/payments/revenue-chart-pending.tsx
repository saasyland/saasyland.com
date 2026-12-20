import type { JSX } from "react"

import { REVENUE_SUMMARY } from "~/src/modules/order/order.constants"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PanelHeaderPending } from "~/src/presentation/components/custom/admin/dashboard/panel-header-pending"
import { TimeSeriesChartPending } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart-pending"

export const RevenueChartPending = (): JSX.Element => (
  <Card>
    <PanelHeaderPending />
    <CardContent className="flex flex-col gap-5">
      <Skeleton className="h-8 w-28 rounded-md" />
      <div className="flex flex-wrap gap-4 *:grow *:basis-40">
        {REVENUE_SUMMARY.map((figure) => (
          <div key={figure}>
            <Skeleton className="h-lh w-24 scale-y-70 text-label" />
            <Skeleton className="mt-1 h-lh w-28 scale-y-70 text-headline-support" />
          </div>
        ))}
      </div>
      <TimeSeriesChartPending />
    </CardContent>
  </Card>
)
