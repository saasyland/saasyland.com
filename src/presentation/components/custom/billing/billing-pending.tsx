import type { JSX } from "react"

import { useQueryClient } from "@tanstack/react-query"

import { RECENT_ORDERS_LIMIT } from "~/src/modules/order/order.constants"
import { currentOrdersQuery, recentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"
import { currentSubscriptionsQuery } from "~/src/modules/subscription/use-cases/get-current-subscriptions"

import { Card, CardAction, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"

const usePendingBilling = () => {
  const queryClient = useQueryClient()

  const orders = queryClient.getQueryData(currentOrdersQuery.queryKey)?.orders ?? []
  const subscriptions = queryClient.getQueryData(currentSubscriptionsQuery.queryKey)?.subscriptions ?? []

  return {
    hasHistory: orders.length + subscriptions.length > 0,
    orders: orders.map(({ id }) => id),
    subscriptions: subscriptions.map(({ id }) => id),
  }
}

const RowPending = ({ hasAction }: Readonly<{ hasAction: boolean }>): JSX.Element => (
  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3 first:pt-0 last:pb-0">
    <div className="flex min-w-0 flex-col gap-0.5">
      <Skeleton className="h-lh w-40 scale-y-70 text-sm" />
      <Skeleton className="h-lh w-24 scale-y-70 text-spec" />
    </div>
    <div className="flex items-center gap-4">
      <div className="flex flex-col items-end gap-1">
        <Skeleton className="h-lh w-16 scale-y-70 text-sm" />
        <Skeleton className="h-5.5 w-14 rounded-md" />
      </div>
      {hasAction && <Skeleton className="h-7 w-20 rounded-md" />}
    </div>
  </div>
)

const CardPending = ({ hasAction, rows }: Readonly<{ hasAction: boolean; rows: readonly string[] }>): JSX.Element => (
  <Card>
    <CardHeader>
      <Skeleton className="h-lh w-28 scale-y-70 text-base leading-snug" />
      <Skeleton className="h-lh w-72 max-w-full scale-y-70 text-sm" />
    </CardHeader>
    <CardContent className="flex flex-col gap-4">
      {rows.length === 0 && <Skeleton className="h-lh w-56 scale-y-70 text-sm" />}
      <div className="flex flex-col divide-y divide-border empty:hidden">
        {rows.map((row) => (
          <RowPending hasAction={hasAction} key={row} />
        ))}
      </div>
    </CardContent>
  </Card>
)

export const BillingHistoryPending = (): JSX.Element => {
  const view = usePendingBilling()

  return (
    <>
      {view.subscriptions.length > 0 && <CardPending hasAction={false} rows={view.subscriptions} />}
      <CardPending hasAction rows={view.orders} />
    </>
  )
}

export const AppBillingPending = (): JSX.Element => {
  const view = usePendingBilling()

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeaderPending />
        {view.hasHistory && <Skeleton className="h-7 w-32 rounded-md" />}
      </div>
      <BillingHistoryPending />
    </div>
  )
}

const RECENT_ORDER_ROWS = Array.from({ length: RECENT_ORDERS_LIMIT }, (_, row) => String(row))

export const RecentOrdersPending = (): JSX.Element => {
  const queryClient = useQueryClient()

  const orders = queryClient.getQueryData(recentOrdersQuery.queryKey)?.orders
  const rows = orders === undefined ? RECENT_ORDER_ROWS : orders.slice(0, RECENT_ORDERS_LIMIT).map(({ id }) => id)

  return (
    <Card className="lg:col-span-1">
      <CardHeader>
        <Skeleton className="h-lh w-32 scale-y-70 text-base leading-snug" />
        <CardAction>
          <Skeleton className="h-lh w-14 scale-y-70 text-body-sm" />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {rows.length === 0 && (
          <div className="flex flex-col items-center gap-4 rounded-lg border p-6">
            <Skeleton className="mb-2 size-14 rounded-lg" />
            <Skeleton className="h-lh w-32 scale-y-70 text-base" />
            <Skeleton className="h-lh w-48 max-w-full scale-y-70 text-sm" />
            <Skeleton className="h-7 w-28 rounded-md" />
          </div>
        )}
        <div className="flex flex-col divide-y divide-border empty:hidden">
          {rows.map((row) => (
            <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0" key={row}>
              <div className="flex min-w-0 flex-col gap-1">
                <Skeleton className="h-lh w-32 scale-y-70 text-body-sm" />
                <Skeleton className="h-lh w-20 scale-y-70 text-spec" />
              </div>
              <div className="flex flex-col items-end gap-1">
                <Skeleton className="h-lh w-14 scale-y-70 text-body-sm" />
                <Skeleton className="h-5.5 w-12 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
