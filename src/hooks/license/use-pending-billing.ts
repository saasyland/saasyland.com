import { useQueryClient } from "@tanstack/react-query"

import { currentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"
import { currentSubscriptionsQuery } from "~/src/modules/subscription/use-cases/get-current-subscriptions"

export const usePendingBilling = () => {
  const queryClient = useQueryClient()

  const orders = queryClient.getQueryData(currentOrdersQuery.queryKey)?.orders ?? []
  const subscriptions = queryClient.getQueryData(currentSubscriptionsQuery.queryKey)?.subscriptions ?? []

  return {
    hasHistory: orders.length + subscriptions.length > 0,
    orders: orders.map(({ id }) => id),
    subscriptions: subscriptions.map(({ id }) => id),
  }
}
