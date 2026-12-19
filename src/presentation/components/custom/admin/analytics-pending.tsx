import type { JSX } from "react"

import {
  ANALYTICS_RANGES,
  CHURN_FIGURES,
  FUNNEL_STEPS,
  RETENTION_SHARES,
  TRAFFIC_BREAKDOWNS,
  TRAFFIC_FIGURES,
} from "~/src/data/admin-analytics"

import { Card } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { GridPanelPending } from "~/src/presentation/components/custom/admin/dashboard/grid-panel-pending"
import { TimeSeriesChartPending } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart-pending"
import { DataGridPending } from "~/src/presentation/components/custom/data-grid/data-grid-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"

export const DASHBOARD_COLUMN_SIZES = {
  count: 184,
  date: 176,
  name: 256,
  user: 280,
} as const

const CountPending = (): JSX.Element => <Skeleton className="ml-auto h-lh w-10 scale-y-70 text-sm" />

const CardHeadingPending = (): JSX.Element => (
  <div className="max-w-2xl">
    <Skeleton className="h-lh w-40 scale-y-70 text-title" />
    <div className="mt-1 flex flex-col text-body-sm">
      <Skeleton className="h-lh w-120 max-w-full scale-y-70" />
      <Skeleton className="h-lh w-80 max-w-full scale-y-70" />
    </div>
  </div>
)

const FigurePending = (): JSX.Element => (
  <div>
    <Skeleton className="h-lh w-24 scale-y-70 text-label" />
    <Skeleton className="mt-1 h-lh w-20 scale-y-70 text-headline-support" />
  </div>
)

export const TrafficOverviewPending = (): JSX.Element => (
  <Card className="flex flex-col gap-5 p-5">
    <CardHeadingPending />
    <div className="grid grid-cols-2 gap-4">
      {TRAFFIC_FIGURES.map((figure) => (
        <FigurePending key={figure} />
      ))}
    </div>
    <TimeSeriesChartPending />
  </Card>
)

const BREAKDOWN_PENDING_COLUMNS = [
  { cell: <Skeleton className="h-lh w-40 scale-y-70 text-sm" />, id: "label", width: DASHBOARD_COLUMN_SIZES.user },
  { cell: <CountPending />, id: "count", width: DASHBOARD_COLUMN_SIZES.count },
]

export const TrafficBreakdownPending = (): JSX.Element => (
  <div className="flex flex-col gap-2">
    <div className="flex h-8 w-fit gap-1 rounded-md bg-muted p-[3px]">
      {TRAFFIC_BREAKDOWNS.map((breakdown) => (
        <Skeleton className="h-full w-20 rounded-sm" key={breakdown} />
      ))}
    </div>
    <Skeleton className="mt-2 h-lh w-72 max-w-full scale-y-70 text-body-sm" />
    <DataGridPending columns={BREAKDOWN_PENDING_COLUMNS} hasSearch={false} />
  </div>
)

export const SalesFunnelPending = (): JSX.Element => (
  <Card className="flex flex-col gap-5 p-5">
    <CardHeadingPending />
    <ol className="flex flex-col gap-4">
      {FUNNEL_STEPS.map((step) => (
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

const RETENTION_PENDING_COLUMNS = [
  { cell: <Skeleton className="h-lh w-28 scale-y-70 text-sm" />, id: "month", width: DASHBOARD_COLUMN_SIZES.date },
  { cell: <CountPending />, id: "buyers", width: DASHBOARD_COLUMN_SIZES.count },
  ...RETENTION_SHARES.map((share) => ({ cell: <CountPending />, id: share, width: DASHBOARD_COLUMN_SIZES.count })),
]

export const BuyerRetentionPending = (): JSX.Element => <GridPanelPending columns={RETENTION_PENDING_COLUMNS} hasSearch={false} />

export const ChurnFiguresPending = (): JSX.Element => (
  <Card className="flex flex-col gap-5 p-5">
    <CardHeadingPending />
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {CHURN_FIGURES.map((figure) => (
        <div key={figure}>
          <FigurePending />
          <Skeleton className="mt-1 h-lh w-48 scale-y-70 text-spec" />
        </div>
      ))}
    </div>
  </Card>
)

export const AdminAnalyticsPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8 pb-8">
    <PageHeaderPending>
      <Skeleton className="h-lh w-120 max-w-full scale-y-70 text-body-sm" />
      <Skeleton className="h-lh w-96 max-w-full scale-y-70 text-body-sm" />
    </PageHeaderPending>
    <div className="flex">
      {ANALYTICS_RANGES.map((range) => (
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
