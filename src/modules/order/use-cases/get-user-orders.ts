import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, desc, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { ORDER } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import { countsAsRevenue, moneyOf, netAmount, refundedWithTax, revenueByCurrency } from "~/src/modules/order/order.server"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const getUserOrders = createServerFn({ method: HTTP.METHOD.GET })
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
          refunded: refundedWithTax,
          status: order.status,
          totalAmount: order.totalAmount,
        })
        .from(order)
        .where(owned)
        .orderBy(desc(order.placedAt), desc(order.id)),
      db.select({ currency: order.currency, net: netAmount }).from(order).where(and(owned, countsAsRevenue)).groupBy(order.currency),
    ])

    return {
      orders: rows.map(({ currency, description, id, placedAt, refunded, status, totalAmount }) => ({
        description,
        id,
        placedAt,
        refunded: moneyOf({ code: currency, minorUnits: refunded }),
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
