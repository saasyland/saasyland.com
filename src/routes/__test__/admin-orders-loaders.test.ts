import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { leafRouteMatch } from "~/src/platform/testing/lib/route-match"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { orderRow } from "~/src/modules/order/__test__/fixtures/order"
import { POLAR_READ } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import { getCustomersPageQuery } from "~/src/modules/order/use-cases/get-customers"
import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"
import { orderFiltersQuery } from "~/src/modules/order/use-cases/get-order-filters"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"
import { getOrdersPageQuery } from "~/src/modules/order/use-cases/get-orders"
import { userOrdersQuery } from "~/src/modules/order/use-cases/get-user-orders"

import {
  EMPTY_PAGE,
  expectLocalizedAdminPage,
  expectPrefetched,
  expectPrefetchedPage,
  loadAsAdmin,
} from "~/src/routes/__test__/fixtures/admin-router"

import { ROUTES } from "~/src/routes"

const ORDER = orderRow({ description: "Agency", id: "ord_loader" })

beforeEach(async () => {
  await db.delete(order)
})

afterEach(() => vi.restoreAllMocks())

describe("admin order route loaders", () => {
  it("loads the orders and the products, discounts and countries to filter them by at /admin/orders", async () => {
    vi.spyOn(orderFiltersQuery, "queryFn")
    const router = await loadAsAdmin({ path: "/admin/orders" })

    expectLocalizedAdminPage(router)
    expectPrefetchedPage({ data: EMPTY_PAGE, queryKey: getOrdersPageQuery().queryKey, router })
    expectPrefetched({ data: { countries: [], discounts: [], products: [] }, query: orderFiltersQuery, router })
  })

  it("loads an order with the page title of its product, and streams Polar's part, which falls back when Polar does not know it", async () => {
    await db.insert(order).values(ORDER)
    const router = await loadAsAdmin({ path: `/admin/orders/${ORDER.id}` })
    const match = leafRouteMatch(router)

    expect(match?.status).toBe("success")
    expect(match?.loaderData).toStrictEqual({ locale: "en-US", pathname: `/admin/orders/${ORDER.id}`, title: "Agency" })
    expect(router.options.context.queryClient.getQueryData(getOrderQuery({ orderId: ORDER.id }).queryKey)).toHaveProperty(
      "order.id",
      ORDER.id,
    )

    await vi.waitFor(() => {
      expect(router.options.context.queryClient.getQueryData(orderPolarQuery({ orderId: ORDER.id }).queryKey)).toHaveProperty("polar", {
        read: POLAR_READ.UNAVAILABLE,
      })
    })
  })

  it("answers not found for an order the copy does not have", async () => {
    const router = await loadAsAdmin({ path: "/admin/orders/ord_missing" })

    expect(leafRouteMatch(router)?.status).toBe("notFound")
  })

  it("loads the customers tab of user management", async () => {
    const router = await loadAsAdmin({ path: "/admin/users/customers" })

    expectLocalizedAdminPage(router)
    expectPrefetchedPage({ data: EMPTY_PAGE, queryKey: getCustomersPageQuery().queryKey, router })
  })

  it("loads the orders of a profile with the profile", async () => {
    const router = await loadAsAdmin({ path: "/admin/users/ord-buyer" })
    const { queryClient } = router.options.context

    expect(queryClient.getQueryData(userOrdersQuery({ userId: "ord-buyer" }).queryKey)).toStrictEqual({ orders: [], revenue: [] })
  })

  it.each([ROUTES.ADMIN.ORDERS, `${ROUTES.ADMIN.ORDERS}/ord_missing`, ROUTES.ADMIN.USERS.CUSTOMERS])(
    "stops an editor at %s before the page or its data loads",
    async (path) => {
      const router = await loadAsAdmin({ path, session: createAuthSessionFixture({ role: ROLE_CODES.EDITOR }) })

      expect(router.state.matches).toStrictEqual([])
      expect(router.options.context.queryClient.getQueryState(getOrdersPageQuery().queryKey)).toBeUndefined()
      expect(router.options.context.queryClient.getQueryState(getCustomersPageQuery().queryKey)).toBeUndefined()
    },
  )
})
