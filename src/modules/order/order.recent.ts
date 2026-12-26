import type { QueryClient } from "@tanstack/react-query"

import { recentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"

import { attemptAsync } from "~/src/lib/errors/result"

export const loadRecentOrders = ({ queryClient }: { readonly queryClient: QueryClient }): void => {
  void attemptAsync(() => queryClient.query({ ...recentOrdersQuery, staleTime: "static" }))
}
