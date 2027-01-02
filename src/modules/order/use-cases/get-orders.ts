import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { type SQL, and, count, desc, eq, isNotNull, isNull } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyContains, oneOf, sortedBy, withinAmounts, withinDates } from "~/src/integrations/drizzle-orm/drizzle.search"

import { HTTP } from "~/src/modules/_core/constants/http"
import { ORDER } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import { accountId, billingCountryOf, moneyOf, orderDiscountOf, refundedWithTax } from "~/src/modules/order/order.server"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { user } from "~/src/modules/user/user.schema"

import { totalOf } from "~/src/lib/collections/total"

const sortColumns = {
  placedAt: order.placedAt,
  refundedAmount: refundedWithTax,
  status: order.status,
  totalAmount: order.totalAmount,
}

const SEARCHED = [order.id, order.customerId, order.description, user.name, user.email]

const CUSTOMER_TEXT = [order.customerId, user.name, user.email]

const DISCOUNT_PRESENCE: Readonly<Record<string, SQL>> = {
  [ORDER.DISCOUNT_FILTER.ANY]: isNotNull(order.discountId),
  [ORDER.DISCOUNT_FILTER.NONE]: isNull(order.discountId),
}

const discounted = (discount: Order["orderFilters"]["discount"]): SQL[] => {
  if (discount) {
    return [DISCOUNT_PRESENCE[discount] ?? eq(order.discountId, discount)]
  }

  return []
}

const matching = ({
  filters: { country, customer, discount, placedAt, product, status, totalAmount },
  search,
}: {
  readonly filters: Order["orderFilters"]
  readonly search: string | undefined
}): SQL | undefined =>
  and(
    ...anyContains({ columns: SEARCHED, text: search }),
    ...anyContains({ columns: CUSTOMER_TEXT, text: customer }),
    ...discounted(discount),
    ...oneOf({ column: order.billingCountry, values: country }),
    ...withinDates({ expression: order.placedAt, range: placedAt }),
    ...oneOf({ column: order.productId, values: product }),
    ...oneOf({ column: order.status, values: status }),
    ...withinAmounts({ currency: order.currency, minorUnits: order.totalAmount, range: totalAmount }),
  )

export const getOrders = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: Order["getOrders"]) => orderZodSchemas.getOrders.parse(input))
  .handler(async ({ data }) => {
    const where = matching({ filters: data.filters, search: data.search })
    const [rows, totals] = await db.batch([
      db
        .select({
          billingCountry: order.billingCountry,
          currency: order.currency,
          customerId: order.customerId,
          description: order.description,
          discountAmount: order.discountAmount,
          discountCode: order.discountCode,
          discountId: order.discountId,
          discountName: order.discountName,
          id: order.id,
          placedAt: order.placedAt,
          refunded: refundedWithTax,
          status: order.status,
          totalAmount: order.totalAmount,
          user: { email: user.email, id: accountId, name: user.name },
        })
        .from(order)
        .leftJoin(user, eq(order.userId, user.id))
        .where(where)
        .orderBy(...sortedBy({ columns: sortColumns, sorting: data.sorting }), desc(order.placedAt), desc(order.id))
        .limit(data.pageSize)
        .offset(data.pageIndex * data.pageSize),
      db.select({ total: count() }).from(order).leftJoin(user, eq(order.userId, user.id)).where(where),
    ])

    return {
      rows: rows.map((row) => ({
        billingCountry: billingCountryOf(row.billingCountry),
        customerId: row.customerId,
        description: row.description,
        discount: orderDiscountOf(row),
        id: row.id,
        placedAt: row.placedAt,
        refunded: moneyOf({ code: row.currency, minorUnits: row.refunded }),
        status: row.status,
        total: moneyOf({ code: row.currency, minorUnits: row.totalAmount }),
        user: row.user,
      })),
      total: totalOf({ rows: totals, value: ({ total }) => total }),
    }
  })

export const ordersPageQuery = (input: Order["getOrders"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof getOrders>>>({
    queryFn: ({ signal }) => getOrders({ data: input, signal }),
    queryKey: [...ORDER.QUERY_KEYS.LIST, orderZodSchemas.getOrders.parse(input)],
  })
