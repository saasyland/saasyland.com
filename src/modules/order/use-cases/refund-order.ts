import { PolarClientError } from "@polar-sh/sdk"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { toMinorUnits } from "~/src/modules/_core/constants/currency"
import { AppError, ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { ORDER_MUTATION_KEYS } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { moneyOf } from "~/src/modules/order/order.utils"
import { orderZodSchemas } from "~/src/modules/order/order.zod"

const rethrowPolarError = (error: unknown): never => {
  if (error instanceof PolarClientError && error.statusCode === HTTP_STATUS.NOT_FOUND) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  throw error
}

export const refundOrder = createServerFn({ method: "POST" })
  .middleware([authorized({ order: ["refund"] })])
  .validator((input: Order["refundOrder"]) => orderZodSchemas.refundOrder.parse(input))
  .handler(async ({ context: { auth }, data: { amount, comment, orderId, reason } }) => {
    const live = await polar.orders.get(orderId).catch(rethrowPolarError)
    const { currency } = moneyOf(live.refundable_amount, live.currency)
    const minorUnits = toMinorUnits(amount, currency)

    if (minorUnits > live.refundable_amount) {
      throw new AppError(ERROR_CODES.VALIDATION)
    }

    const refund = await polar.refunds.create({
      amount: minorUnits,
      ...(comment !== undefined && { comment }),
      order_id: orderId,
      reason,
    })
    await recordRequestAuditEvent({ action: AUDIT_LOG_ACTION.REFUND, actorId: auth.user.id, targetId: orderId })

    return { amount: moneyOf(refund.amount, refund.currency), id: refund.id, status: refund.status }
  })

export const refundOrderMutation = mutationOptions({
  mutationFn: (data: Order["refundOrder"]) => refundOrder({ data }),
  mutationKey: ORDER_MUTATION_KEYS.REFUND,
})
