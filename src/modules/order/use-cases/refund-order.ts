import { PolarClientError } from "@polar-sh/sdk"
import type { models } from "@polar-sh/sdk/2026-10"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { toMinorUnits } from "~/src/modules/_core/constants/currency"
import { AppError, ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { ORDER_MUTATION_KEYS, ORDER_REFUNDS_PER_PAGE, ORDER_REFUND_LOCK, ORDER_REFUND_METADATA } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { moneyOf } from "~/src/modules/order/order.utils"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { releaseRateLimit, withinRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"

const rethrowPolarError = (error: unknown): never => {
  if (error instanceof PolarClientError && error.statusCode === HTTP_STATUS.NOT_FOUND) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  throw error
}

const REFUSED_REFUND_STATUSES: ReadonlySet<number> = new Set([HTTP_STATUS.BAD_REQUEST, HTTP_STATUS.UNPROCESSABLE_CONTENT])

const rethrowRefusal = (error: unknown): never => {
  if (error instanceof PolarClientError && REFUSED_REFUND_STATUSES.has(error.statusCode)) {
    console.error("[order] Polar refused a refund", error)
    throw new AppError(ERROR_CODES.VALIDATION)
  }

  throw error
}

const refundOf = ({ amount, currency, id, status }: models.Refund) => ({ amount: moneyOf(amount, currency), id, status })

const earlierRefund = async (orderId: string, idempotencyKey: string): Promise<models.Refund | undefined> => {
  const { items } = await polar.refunds.list({ limit: ORDER_REFUNDS_PER_PAGE, order_id: orderId })

  return items.find(({ metadata }) => metadata[ORDER_REFUND_METADATA.IDEMPOTENCY_KEY] === idempotencyKey)
}

const createRefund = async ({ amount, comment, idempotencyKey, orderId, reason }: Order["refundOrder"], actorId: string) => {
  const live = await polar.orders.get(orderId).catch(rethrowPolarError)
  const earlier = await earlierRefund(orderId, idempotencyKey)

  if (earlier !== undefined) {
    return refundOf(earlier)
  }

  const minorUnits = toMinorUnits(amount, moneyOf(live.refundable_amount, live.currency).currency)

  if (minorUnits > live.refundable_amount) {
    throw new AppError(ERROR_CODES.VALIDATION)
  }

  const refund = await polar.refunds
    .create({
      amount: minorUnits,
      ...(comment !== undefined && { comment }),
      metadata: { [ORDER_REFUND_METADATA.IDEMPOTENCY_KEY]: idempotencyKey },
      order_id: orderId,
      reason,
    })
    .catch(rethrowRefusal)
  await recordRequestAuditEvent({ action: AUDIT_LOG_ACTION.REFUND, actorId, targetId: orderId })

  return refundOf(refund)
}

export const refundOrder = createServerFn({ method: "POST" })
  .middleware([authorized({ order: ["refund"] })])
  .validator((input: Order["refundOrder"]) => orderZodSchemas.refundOrder.parse(input))
  .handler(async ({ context: { auth }, data }) => {
    const lock = `${ORDER_REFUND_LOCK.KIND}:${data.orderId}`

    if (!(await withinRateLimit({ key: lock, limit: 1, windowSeconds: ORDER_REFUND_LOCK.SECONDS }))) {
      throw new AppError(ERROR_CODES.CONFLICT)
    }

    try {
      return await createRefund(data, auth.user.id)
    } finally {
      await releaseRateLimit(lock)
    }
  })

export const refundOrderMutation = mutationOptions({
  mutationFn: (data: Order["refundOrder"]) => refundOrder({ data }),
  mutationKey: ORDER_MUTATION_KEYS.REFUND,
})
