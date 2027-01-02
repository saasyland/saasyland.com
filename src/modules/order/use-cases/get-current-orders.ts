import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { desc, eq } from "drizzle-orm"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { ORDER } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import { moneyOf, refundedWithTax } from "~/src/modules/order/order.server"

export const getCurrentOrders = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .handler(async ({ context }) => {
    const rows = await db
      .select({
        checkoutId: order.checkoutId,
        currency: order.currency,
        description: order.description,
        id: order.id,
        invoiceNumber: order.invoiceNumber,
        placedAt: order.placedAt,
        refunded: refundedWithTax,
        status: order.status,
        totalAmount: order.totalAmount,
      })
      .from(order)
      .where(eq(order.userId, context.auth.user.id))
      .orderBy(desc(order.placedAt), desc(order.id))

    return {
      orders: rows.map(({ checkoutId, currency, description, id, invoiceNumber, placedAt, refunded, status, totalAmount }) => ({
        checkoutId,
        description,
        id,
        invoiceNumber,
        placedAt,
        refunded: moneyOf({ code: currency, minorUnits: refunded }),
        status,
        total: moneyOf({ code: currency, minorUnits: totalAmount }),
      })),
    }
  })

const fetchCurrentOrders = () => getCurrentOrders()

export const currentOrdersQuery = queryOptions({ queryFn: fetchCurrentOrders, queryKey: ORDER.QUERY_KEYS.CURRENT })

export const recentOrdersQuery = queryOptions({ queryFn: fetchCurrentOrders, queryKey: ORDER.QUERY_KEYS.CURRENT_RECENT })
