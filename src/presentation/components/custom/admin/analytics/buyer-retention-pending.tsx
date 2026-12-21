import type { JSX } from "react"

import { RETENTION_SHARES } from "~/src/data/admin-analytics"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { ANALYTICS_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/analytics/analytics-column-sizes"
import { AnalyticsCountPending } from "~/src/presentation/components/custom/admin/analytics/analytics-count-pending"
import { GridPanelPending } from "~/src/presentation/components/custom/admin/dashboard/grid-panel-pending"

const COLUMNS = [
  { cell: <Skeleton className="h-lh w-28 scale-y-70 text-sm" />, id: "month", width: ANALYTICS_COLUMN_SIZES.date },
  { cell: <AnalyticsCountPending />, id: "buyers", width: ANALYTICS_COLUMN_SIZES.count },
  ...RETENTION_SHARES.map((share) => ({ cell: <AnalyticsCountPending />, id: share, width: ANALYTICS_COLUMN_SIZES.count })),
]

export const BuyerRetentionPending = (): JSX.Element => <GridPanelPending columns={COLUMNS} hasSearch={false} />
