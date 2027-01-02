import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, desc, eq, inArray, notExists } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"
import { revokedOrder } from "~/src/modules/license/use-cases/revoke-license"
import { order } from "~/src/modules/order/order.schema"
import { polarOrderUrl } from "~/src/modules/order/order.server"

export const getUnlicensedOrders = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ order: ["read"] })])
  .handler(async () => {
    const licenseProducts = inArray(order.productId, Object.values(POLAR_PRODUCT_IDS))
    const licensed = db.select({ id: license.id }).from(license).where(eq(license.polarOrderId, order.id))
    const revoked = revokedOrder(order.id)
    const rows = await db
      .select({
        currency: order.currency,
        customerId: order.customerId,
        id: order.id,
        placedAt: order.placedAt,
        totalAmount: order.totalAmount,
      })
      .from(order)
      .where(and(eq(order.status, POLAR.ORDER_STATUS.PAID), licenseProducts, notExists(licensed), notExists(revoked)))
      .orderBy(desc(order.placedAt), desc(order.id))

    return {
      rows: rows.map((row) => {
        const currency = fieldsZodSchemas.currencyCode.parse(row.currency)

        return {
          amount: fromMinorUnits({ currency, minorUnits: row.totalAmount }),
          currency,
          customerId: row.customerId,
          id: row.id,
          placedAt: row.placedAt,
          polarUrl: polarOrderUrl(row.id),
        }
      }),
    }
  })

export const unlicensedOrdersQuery = queryOptions({ queryFn: () => getUnlicensedOrders(), queryKey: LICENSE.QUERY_KEYS.UNLICENSED_ORDERS })
