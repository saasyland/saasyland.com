import { QueryClient } from "@tanstack/react-query"
import { expect, it, vi } from "vite-plus/test"

import { recentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"

import { loadRecentOrders } from "~/src/lib/recent-orders"

it("starts loading the orders without waiting for them", () => {
  const queryClient = new QueryClient()
  const query = vi.spyOn(queryClient, "query").mockResolvedValue({ orders: [] })

  loadRecentOrders({ queryClient })

  expect(query).toHaveBeenCalledWith(expect.objectContaining({ queryKey: recentOrdersQuery.queryKey }))
})
