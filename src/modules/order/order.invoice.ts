import "@tanstack/react-start/server-only"

import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"

import { foundRow } from "~/src/modules/_core/utils/rows"
import { ORDER_INVOICE_STATUS } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

interface OwnedOrder {
  readonly orderId: Order["select"]["id"]
  readonly userId: User["select"]["id"]
}

export const ownedOrderInvoice = async ({ orderId, userId }: OwnedOrder) => {
  const rows = await db
    .select({ id: order.id })
    .from(order)
    .where(and(eq(order.id, orderId), eq(order.userId, userId)))
    .limit(1)
  foundRow(rows)

  const { is_invoice_generated: isInvoiceGenerated } = await polar.orders.get(orderId)

  if (isInvoiceGenerated) {
    const { url } = await polar.orders.invoice(orderId)

    return { status: ORDER_INVOICE_STATUS.ISSUED, url } as const
  }

  return { status: ORDER_INVOICE_STATUS.PENDING } as const
}
