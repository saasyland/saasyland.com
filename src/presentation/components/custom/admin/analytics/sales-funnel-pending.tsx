import type { JSX } from "react"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"

import { Card } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AnalyticsHeadingPending } from "~/src/presentation/components/custom/admin/analytics/analytics-heading-pending"

export const SalesFunnelPending = (): JSX.Element => (
  <Card className="flex flex-col gap-5 p-5">
    <AnalyticsHeadingPending />
    <ol className="flex flex-col gap-4">
      {ANALYTICS.FUNNEL_STEPS.map((step) => (
        <li className="flex flex-col gap-3" key={step}>
          <div className="flex justify-between">
            <Skeleton className="h-lh w-40 scale-y-70 text-sm" />
            <Skeleton className="h-lh w-10 scale-y-70 text-sm" />
          </div>
          <Skeleton className="h-1 w-full rounded-full" />
        </li>
      ))}
    </ol>
  </Card>
)
