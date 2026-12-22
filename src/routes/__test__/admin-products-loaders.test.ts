import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { leafRouteMatch } from "~/src/platform/testing/lib/route-match"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { polarProductsQuery } from "~/src/integrations/polar/polar.products"

import { POLAR_READ } from "~/src/modules/order/order.constants"
import { productSalesQuery } from "~/src/modules/order/use-cases/get-product-sales"

import { expectLocalizedAdminPage, expectPrefetched, loadAsAdmin } from "~/src/routes/__test__/fixtures/admin-router"

import { ROUTES } from "~/src/routes"

afterEach(() => vi.restoreAllMocks())

describe("admin products route loaders", () => {
  it("loads localized metadata for an authorized administrator at /admin/products", async () => {
    expectLocalizedAdminPage(await loadAsAdmin({ path: "/admin/products" }))
  })

  it("reads the Polar catalogue and the sales from the copies of the orders for /admin/products", async () => {
    vi.spyOn(polarProductsQuery, "queryFn")
    vi.spyOn(productSalesQuery, "queryFn")
    const router = await loadAsAdmin({ path: "/admin/products" })
    await vi.waitFor(() => {
      expect(router.options.context.queryClient.isFetching()).toBe(0)
    })
    expectPrefetched({ data: expect.objectContaining({ read: POLAR_READ.AVAILABLE }), query: polarProductsQuery, router })
    expectPrefetched({ data: { products: [] }, query: productSalesQuery, router })
  })

  it("renders /admin/products without waiting for the Polar catalogue, which streams in after", async () => {
    vi.spyOn(polarProductsQuery, "queryFn").mockReturnValue(Promise.withResolvers<never>().promise)
    const router = await loadAsAdmin({ path: ROUTES.ADMIN.PRODUCTS })

    expect(leafRouteMatch(router)?.status).toBe("success")
    expect(router.options.context.queryClient.getQueryState(polarProductsQuery.queryKey)?.status).toBe("pending")
  })

  it("reads nothing from Polar for /admin, whose figures all come from D1", async () => {
    vi.spyOn(polarProductsQuery, "queryFn")
    const router = await loadAsAdmin({ path: ROUTES.ADMIN.INDEX })
    await vi.waitFor(() => {
      expect(router.options.context.queryClient.isFetching()).toBe(0)
    })

    expect(leafRouteMatch(router)?.status).toBe("success")
    expect(polarProductsQuery.queryFn).not.toHaveBeenCalled()
  })

  it("stops an editor at /admin/products before the catalogue or the sales load", async () => {
    vi.spyOn(polarProductsQuery, "queryFn")
    vi.spyOn(productSalesQuery, "queryFn")
    const router = await loadAsAdmin({ path: ROUTES.ADMIN.PRODUCTS, session: createAuthSessionFixture({ role: ROLE_CODES.EDITOR }) })

    expect(router.state.matches).toStrictEqual([])
    expect(polarProductsQuery.queryFn).not.toHaveBeenCalled()
    expect(productSalesQuery.queryFn).not.toHaveBeenCalled()
  })
})
