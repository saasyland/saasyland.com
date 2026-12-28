import type { JSX } from "react"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"

import { Card } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AnalyticsFigurePending } from "~/src/presentation/components/custom/admin/analytics/analytics-figure-pending"
import { AnalyticsHeadingPending } from "~/src/presentation/components/custom/admin/analytics/analytics-heading-pending"

export const ChurnFiguresPending = (): JSX.Element => (
  <Card className="flex flex-col gap-5 p-5">
    <AnalyticsHeadingPending />
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {ANALYTICS.CHURN_FIGURES.map((figure) => (
        <div key={figure}>
          <AnalyticsFigurePending />
          <Skeleton className="mt-1 h-lh w-48 scale-y-70 text-spec" />
        </div>
      ))}
    </div>
  </Card>
)
