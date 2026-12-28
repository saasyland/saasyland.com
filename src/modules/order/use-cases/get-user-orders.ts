import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, desc, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ORDER } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import { countsAsRevenue, moneyOf, netAmount, revenueByCurrency } from "~/src/modules/order/order.server"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const getUserOrders = createServerFn({ method: "GET" })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: User["userIdInput"]) => userZodSchemas.userIdInput.parse(input))
  .handler(async ({ data: { userId } }) => {
    const owned = eq(order.userId, userId)
    const [rows, revenue] = await db.batch([
      db
        .select({
          currency: order.currency,
          description: order.description,
          id: order.id,
          placedAt: order.placedAt,
          refundedAmount: order.refundedAmount,
          status: order.status,
          totalAmount: order.totalAmount,
        })
        .from(order)
        .where(owned)
        .orderBy(desc(order.placedAt), desc(order.id)),
      db.select({ currency: order.currency, net: netAmount }).from(order).where(and(owned, countsAsRevenue)).groupBy(order.currency),
    ])

    return {
      orders: rows.map(({ currency, description, id, placedAt, refundedAmount, status, totalAmount }) => ({
        description,
        id,
        placedAt,
        refunded: moneyOf({ code: currency, minorUnits: refundedAmount }),
        status,
        total: moneyOf({ code: currency, minorUnits: totalAmount }),
      })),
      revenue: revenueByCurrency(revenue),
    }
  })

export const userOrdersQuery = (input: User["userIdInput"]) =>
  queryOptions({
    queryFn: () => getUserOrders({ data: input }),
    queryKey: [...ORDER.QUERY_KEYS.USER, input],
  })
