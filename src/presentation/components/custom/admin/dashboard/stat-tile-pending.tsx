import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { DASHBOARD_STAT_TILE_CLASS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-styles"
import { StatFiguresPending } from "~/src/presentation/components/custom/admin/dashboard/stat-figures-pending"

export const StatTilePending = (): JSX.Element => (
  <div className={DASHBOARD_STAT_TILE_CLASS}>
    <dt className="flex items-start justify-between gap-3">
      <Skeleton className="h-lh w-32 scale-y-70 text-body-sm" />
      <Skeleton className="size-8 rounded-md" />
    </dt>
    <StatFiguresPending />
  </div>
)
