import type { JSX } from "react"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { BuyerRetentionPending } from "~/src/presentation/components/custom/admin/analytics/buyer-retention-pending"
import { ChurnFiguresPending } from "~/src/presentation/components/custom/admin/analytics/churn-figures-pending"
import { SalesFunnelPending } from "~/src/presentation/components/custom/admin/analytics/sales-funnel-pending"
import { TrafficBreakdownPending } from "~/src/presentation/components/custom/admin/analytics/traffic-breakdown-pending"
import { TrafficOverviewPending } from "~/src/presentation/components/custom/admin/analytics/traffic-overview-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

export const AdminAnalyticsPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8 pb-8">
    <PageHeaderPending>
      <Skeleton className="h-lh w-120 max-w-full scale-y-70 text-body-sm" />
      <Skeleton className="h-lh w-96 max-w-full scale-y-70 text-body-sm" />
    </PageHeaderPending>
    <div className="flex">
      {ANALYTICS.RANGES.map((range) => (
        <Skeleton className="h-7 w-18 rounded-none first:rounded-l-md last:rounded-r-md" key={range} />
      ))}
    </div>
    <TrafficOverviewPending />
    <TrafficBreakdownPending />
    <SalesFunnelPending />
    <BuyerRetentionPending />
    <ChurnFiguresPending />
  </div>
)
