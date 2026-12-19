import { useQueryClient } from "@tanstack/react-query"

import { currentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"
import { currentSubscriptionsQuery } from "~/src/modules/subscription/use-cases/get-current-subscriptions"

export interface PendingBilling {
  readonly hasHistory: boolean
  readonly orders: readonly string[]
  readonly subscriptions: readonly string[]
}

export const usePendingBilling = (): PendingBilling => {
  const queryClient = useQueryClient()

  const orders = queryClient.getQueryData(currentOrdersQuery.queryKey)?.orders ?? []
  const subscriptions = queryClient.getQueryData(currentSubscriptionsQuery.queryKey)?.subscriptions ?? []

  return {
    hasHistory: orders.length + subscriptions.length > 0,
    orders: orders.map(({ id }) => id),
    subscriptions: subscriptions.map(({ id }) => id),
  }
}
