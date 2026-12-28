import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { orderRow } from "~/src/modules/order/__test__/fixtures/order"
import { order } from "~/src/modules/order/order.schema"
import { getCustomersPageQuery } from "~/src/modules/order/use-cases/get-customers"
import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"
import { orderFiltersQuery } from "~/src/modules/order/use-cases/get-order-filters"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"
import { getOrdersPageQuery } from "~/src/modules/order/use-cases/get-orders"
import { userOrdersQuery } from "~/src/modules/order/use-cases/get-user-orders"

import { buildTitle } from "~/src/lib/seo/seo"
import { leafMatch, openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

const ORDER = orderRow({ description: "Agency", id: "ord_loader" })

beforeEach(async () => {
  await db.delete(order)
})

describe("admin order loaders", () => {
  it("reads the orders and the products, discounts and countries to filter them by", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.ORDERS.INDEX })
    const { queryClient } = router.options.context

    expect(queryClient.getQueryData(getOrdersPageQuery().queryKey)).toStrictEqual({ rows: [], total: 0 })
    expect(queryClient.getQueryData(orderFiltersQuery.queryKey)).toStrictEqual({ countries: [], discounts: [], products: [] })
  })

  it("titles an order after its product, and streams Polar's part, which falls back when Polar does not know it", async () => {
    await db.insert(order).values(ORDER)

    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: `${ROUTES.ADMIN.ORDERS.INDEX}/${ORDER.id}` })
    const { queryClient } = router.options.context

    expect(leafMatch(router).meta).toContainEqual({ title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: "Agency" }) })
    expect(queryClient.getQueryData(getOrderQuery({ orderId: ORDER.id }).queryKey)).toHaveProperty("order.id", ORDER.id)

    await vi.waitFor(() => {
      expect(queryClient.getQueryData(orderPolarQuery({ orderId: ORDER.id }).queryKey)).toHaveProperty("polar", {
        outcome: READ_OUTCOME.UNAVAILABLE,
      })
    })
  })

  it("answers not found for an order the copy does not have", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: `${ROUTES.ADMIN.ORDERS.INDEX}/ord_missing` })

    expect(router.state.matches.map(({ status }) => status)).toContain("notFound")
  })

  it("reads the first page of the customers", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.USERS.CUSTOMERS })

    expect(router.options.context.queryClient.getQueryData(getCustomersPageQuery().queryKey)).toStrictEqual({ rows: [], total: 0 })
  })

  it("reads the orders of a profile with the profile", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: `${ROUTES.ADMIN.USERS.INDEX}/ord-buyer` })

    expect(router.options.context.queryClient.getQueryData(userOrdersQuery({ userId: "ord-buyer" }).queryKey)).toStrictEqual({
      orders: [],
      revenue: [],
    })
  })

  it.each([ROUTES.ADMIN.ORDERS.INDEX, `${ROUTES.ADMIN.ORDERS.INDEX}/ord_missing`, ROUTES.ADMIN.USERS.CUSTOMERS])(
    "stops an editor at %s before the page or its data loads",
    async (path) => {
      const router = await openPage({ account: { role: AUTH.ROLE.EDITOR }, path })
      const { queryClient } = router.options.context

      expect(router.state.matches).toStrictEqual([])
      expect(queryClient.getQueryState(getOrdersPageQuery().queryKey)).toBeUndefined()
      expect(queryClient.getQueryState(getCustomersPageQuery().queryKey)).toBeUndefined()
    },
  )
})
