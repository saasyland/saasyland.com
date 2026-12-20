import type { JSX } from "react"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PanelHeaderPending } from "~/src/presentation/components/custom/admin/dashboard/panel-header-pending"
import { TimeSeriesChartPending } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart-pending"

export const SignupsChartPending = (): JSX.Element => (
  <Card>
    <PanelHeaderPending />
    <CardContent className="flex flex-col gap-5">
      <Skeleton className="h-lh w-40 scale-y-70 text-headline-support" />
      <TimeSeriesChartPending />
    </CardContent>
  </Card>
)
