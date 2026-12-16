import "@tanstack/react-start/server-only"

import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { ORDER_INVOICE_STATUS } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"

interface OwnedOrder {
  readonly orderId: string
  readonly userId: string
}

export const ownedOrderInvoice = async ({ orderId, userId }: OwnedOrder) => {
  const [owned] = await db
    .select({ id: order.id })
    .from(order)
    .where(and(eq(order.id, orderId), eq(order.userId, userId)))
    .limit(1)

  if (owned === undefined) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  const { is_invoice_generated: isInvoiceGenerated } = await polar.orders.get(orderId)

  if (!isInvoiceGenerated) {
    return { status: ORDER_INVOICE_STATUS.PENDING } as const
  }

  const { url } = await polar.orders.invoice(orderId)

  return { status: ORDER_INVOICE_STATUS.ISSUED, url } as const
}
