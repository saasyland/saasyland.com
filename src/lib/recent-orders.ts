import { type QueryClient, noop } from "@tanstack/react-query"

import { recentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"

export const loadRecentOrders = ({ queryClient }: { readonly queryClient: QueryClient }): void => {
  void queryClient.query({ ...recentOrdersQuery, staleTime: "static" }).catch(noop)
}
