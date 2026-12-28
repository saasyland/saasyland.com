import type { JSX } from "react"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AnalyticsCountPending } from "~/src/presentation/components/custom/admin/analytics/analytics-count-pending"
import { GridPanelPending } from "~/src/presentation/components/custom/admin/analytics/grid-panel-pending"

import { ANALYTICS_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/analytics"

const COLUMNS = [
  { cell: <Skeleton className="h-lh w-28 scale-y-70 text-sm" />, id: "month", width: ANALYTICS_COLUMN_SIZES.date },
  { cell: <AnalyticsCountPending />, id: "buyers", width: ANALYTICS_COLUMN_SIZES.count },
  ...ANALYTICS.RETENTION_SHARES.map((share) => ({ cell: <AnalyticsCountPending />, id: share, width: ANALYTICS_COLUMN_SIZES.count })),
]

export const BuyerRetentionPending = (): JSX.Element => <GridPanelPending columns={COLUMNS} hasSearch={false} />
