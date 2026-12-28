import type { JSX } from "react"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AnalyticsCountPending } from "~/src/presentation/components/custom/admin/analytics/analytics-count-pending"
import { DataGridPending } from "~/src/presentation/components/custom/data-grid/data-grid-pending"

import { ANALYTICS_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/analytics"

const COLUMNS = [
  { cell: <Skeleton className="h-lh w-40 scale-y-70 text-sm" />, id: "label", width: ANALYTICS_COLUMN_SIZES.user },
  { cell: <AnalyticsCountPending />, id: "count", width: ANALYTICS_COLUMN_SIZES.count },
]

export const TrafficBreakdownPending = (): JSX.Element => (
  <div className="flex flex-col gap-2">
    <div className="flex h-8 w-fit gap-1 rounded-md bg-muted p-0.75">
      {ANALYTICS.TRAFFIC.BREAKDOWNS.map((breakdown) => (
        <Skeleton className="h-full w-20 rounded-sm" key={breakdown} />
      ))}
    </div>
    <Skeleton className="mt-2 h-lh w-72 max-w-full scale-y-70 text-body-sm" />
    <DataGridPending columns={COLUMNS} hasSearch={false} />
  </div>
)
