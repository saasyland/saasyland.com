import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { leafRouteMatch } from "~/src/platform/testing/lib/route-match"

import { polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"

import { POLAR_READ } from "~/src/modules/order/order.constants"

import { expectLocalizedAdminPage, expectPrefetched, loadAsAdmin } from "~/src/routes/__test__/fixtures/admin-router"

afterEach(() => vi.restoreAllMocks())

describe("admin discount codes route loader", () => {
  it("loads localized metadata for an authorized administrator at /admin/discounts", async () => {
    expectLocalizedAdminPage(await loadAsAdmin({ path: "/admin/discounts" }))
  })

  it("reads the discount codes from Polar for /admin/discounts", async () => {
    vi.spyOn(polarDiscountsQuery, "queryFn")
    const router = await loadAsAdmin({ path: "/admin/discounts" })
    await vi.waitFor(() => {
      expect(router.options.context.queryClient.isFetching()).toBe(0)
    })
    expectPrefetched({ data: { discounts: [], read: POLAR_READ.AVAILABLE }, query: polarDiscountsQuery, router })
  })

  it("renders /admin/discounts without waiting for Polar, which streams the codes in after", async () => {
    vi.spyOn(polarDiscountsQuery, "queryFn").mockReturnValue(Promise.withResolvers<never>().promise)
    const router = await loadAsAdmin({ path: "/admin/discounts" })

    expect(leafRouteMatch(router)?.status).toBe("success")
    expect(router.options.context.queryClient.getQueryState(polarDiscountsQuery.queryKey)?.status).toBe("pending")
  })
})
