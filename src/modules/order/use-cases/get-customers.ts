import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { type SQL, and, asc, count, desc, eq, inArray, max, sql } from "drizzle-orm"
import type { SQLiteSelect } from "drizzle-orm/sqlite-core"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyContains, flagIs, withinDates, withinNumbers } from "~/src/integrations/drizzle-orm/drizzle.search"

import { ORDER_QUERY_KEYS } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import { accountId, countsAsRevenue, netAmount, revenueByCurrency } from "~/src/modules/order/order.utils"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { user } from "~/src/modules/user/user.schema"

const customers = db
  .select({
    customerId: order.customerId,
    lastOrderAt: sql<Date>`max(${order.placedAt})`.mapWith(order.placedAt).as("last_order_at"),
    orders: count().as("orders"),
    userId: max(order.userId).as("user_id"),
  })
  .from(order)
  .groupBy(order.customerId)
  .as("customers")

const sortColumns = {
  customer: sql`lower(coalesce(${user.name}, ${customers.customerId}))`,
  lastOrderAt: customers.lastOrderAt,
  orders: customers.orders,
  signedUpAt: user.createdAt,
}

const CUSTOMER_TEXT = [customers.customerId, user.name, user.email]

const matching = ({
  options: { customer, emailVerified, lastOrderAt, orders, signedUpAt },
  search,
}: {
  readonly options: Order["customerFilters"]
  readonly search: string
}): SQL | undefined =>
  and(
    ...anyContains({ columns: CUSTOMER_TEXT, text: search }),
    ...anyContains({ columns: CUSTOMER_TEXT, text: customer }),
    ...flagIs({ column: user.emailVerified, flag: emailVerified }),
    ...withinDates({ expression: customers.lastOrderAt, range: lastOrderAt }),
    ...withinNumbers({ expression: customers.orders, range: orders }),
    ...withinDates({ expression: user.createdAt, range: signedUpAt }),
  )

export const getCustomers = createServerFn({ method: "GET" })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: Order["getCustomers"]) => orderZodSchemas.getCustomers.parse(input))
  .handler(async ({ data }) => {
    const where = matching({ options: data.filters, search: data.search })
    const requestedOrder = data.sorting.map((sort) => (sort.desc ? desc : asc)(sortColumns[sort.id]))
    const ordering = [...requestedOrder, desc(customers.lastOrderAt), asc(customers.customerId)]
    const onRequestedPage = <Query extends SQLiteSelect>(query: Query) =>
      query
        .where(where)
        .orderBy(...ordering)
        .limit(data.pageSize)
        .offset(data.pageIndex * data.pageSize)
    const accounts = eq(customers.userId, user.id)
    const pageCustomerIds = onRequestedPage(
      db.select({ customerId: customers.customerId }).from(customers).leftJoin(user, accounts).$dynamic(),
    )
    const pageCustomers = onRequestedPage(
      db
        .select({
          customerId: customers.customerId,
          lastOrderAt: customers.lastOrderAt,
          orders: customers.orders,
          user: { createdAt: user.createdAt, email: user.email, emailVerified: user.emailVerified, id: accountId, name: user.name },
        })
        .from(customers)
        .leftJoin(user, accounts)
        .$dynamic(),
    )
    const pageRevenue = and(countsAsRevenue, inArray(order.customerId, pageCustomerIds))
    const [rows, totals, revenue] = await db.batch([
      pageCustomers,
      db.select({ total: count() }).from(customers).leftJoin(user, accounts).where(where),
      db
        .select({ currency: order.currency, customerId: order.customerId, net: netAmount })
        .from(order)
        .where(pageRevenue)
        .groupBy(order.customerId, order.currency),
    ])
    const revenueOf = Map.groupBy(revenue, ({ customerId }) => customerId)

    return {
      rows: rows.map(({ customerId, lastOrderAt, orders, user: buyer }) => ({
        customerId,
        id: customerId,
        lastOrderAt,
        orders,
        revenue: revenueByCurrency(revenueOf.get(customerId) ?? []),
        user: buyer,
      })),
      total: totals.reduce((sum, { total }) => sum + total, 0),
    }
  })

export const getCustomersPageQuery = (input: Order["getCustomers"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof getCustomers>>>({
    queryFn: () => getCustomers({ data: input }),
    queryKey: [...ORDER_QUERY_KEYS.CUSTOMERS, orderZodSchemas.getCustomers.parse(input)],
  })
