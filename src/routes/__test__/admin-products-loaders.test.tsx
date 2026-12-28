import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { polarProductsQuery } from "~/src/integrations/polar/polar.products"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { productSalesQuery } from "~/src/modules/order/use-cases/get-product-sales"

import { leafMatch, openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

describe("admin products loader", () => {
  it("reads the Polar catalogue and the sales from the copies of the orders", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.PRODUCTS })
    const { queryClient } = router.options.context
    await vi.waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })

    expect(queryClient.getQueryData(polarProductsQuery.queryKey)).toHaveProperty("outcome", READ_OUTCOME.READY)
    expect(queryClient.getQueryData(productSalesQuery.queryKey)).toStrictEqual({ products: [] })
  })

  it("opens the page without waiting for the Polar catalogue, which streams in after", async () => {
    vi.spyOn(polarProductsQuery, "queryFn").mockReturnValue(Promise.withResolvers<never>().promise)

    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.PRODUCTS })

    expect(leafMatch(router).status).toBe("success")
    expect(router.options.context.queryClient.getQueryState(polarProductsQuery.queryKey)).toHaveProperty("status", "pending")
  })

  it("reads nothing from Polar for the dashboard, whose figures all come from D1", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.INDEX })
    const { queryClient } = router.options.context
    await vi.waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })

    expect(leafMatch(router).status).toBe("success")
    expect(queryClient.getQueryState(polarProductsQuery.queryKey)).toBeUndefined()
  })

  it("stops an editor before the catalogue or the sales load", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.EDITOR }, path: ROUTES.ADMIN.PRODUCTS })
    const { queryClient } = router.options.context

    expect(router.state.matches).toStrictEqual([])
    expect(queryClient.getQueryState(polarProductsQuery.queryKey)).toBeUndefined()
    expect(queryClient.getQueryState(productSalesQuery.queryKey)).toBeUndefined()
  })
})
