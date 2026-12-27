import type { models } from "@polar-sh/sdk/2026-10"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"
import { askPolar, isPolarStatus } from "~/src/integrations/polar/polar.errors"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { AppError } from "~/src/modules/_core/utils/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { ORDER_MUTATION_KEYS, ORDER_REFUNDS_PER_PAGE, ORDER_REFUND_LOCK, ORDER_REFUND_METADATA } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { moneyOf } from "~/src/modules/order/order.utils"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { holdLock } from "~/src/modules/rate-limit/rate-limit.lock"
import type { User } from "~/src/modules/user/user.types"

import { logger } from "~/src/lib/errors/logger"
import { attemptExpected } from "~/src/lib/errors/result"

const refundOf = ({ amount, currency, id, status }: models.Refund) => ({
  amount: moneyOf({ code: currency, minorUnits: amount }),
  id,
  status,
})

const earlierRefund = async ({
  idempotencyKey,
  orderId,
}: {
  readonly idempotencyKey: string
  readonly orderId: Order["select"]["id"]
}): Promise<models.Refund | undefined> => {
  const { items } = await polar.refunds.list({ limit: ORDER_REFUNDS_PER_PAGE, order_id: orderId })

  return items.find(({ metadata }) => metadata[ORDER_REFUND_METADATA.IDEMPOTENCY_KEY] === idempotencyKey)
}

const createRefund = async ({
  actorId,
  options: { amount, idempotencyKey, orderId, ...details },
}: {
  readonly actorId: User["select"]["id"]
  readonly options: Order["refundOrder"]
}) => {
  const [live, earlier] = await Promise.all([askPolar(() => polar.orders.get(orderId)), earlierRefund({ idempotencyKey, orderId })])

  if (earlier) {
    return refundOf(earlier)
  }

  const minorUnits = toMinorUnits({ amount, currency: moneyOf({ code: live.currency, minorUnits: live.refundable_amount }).currency })

  if (minorUnits > live.refundable_amount) {
    throw new AppError(ERROR_CODES.VALIDATION)
  }

  const refund = await attemptExpected({
    expected: [
      {
        matches: (error) => isPolarStatus(error, HTTP_STATUS.BAD_REQUEST, HTTP_STATUS.UNPROCESSABLE_CONTENT),
        reason: ERROR_CODES.VALIDATION,
      },
    ],

    run: () =>
      polar.refunds.create({
        ...details,
        amount: minorUnits,
        metadata: { [ORDER_REFUND_METADATA.IDEMPOTENCY_KEY]: idempotencyKey },
        order_id: orderId,
      }),
  })

  if (refund.ok) {
    await recordRequestAuditEvent({ action: AUDIT_LOG_ACTION.REFUND, actorId, targetId: orderId })

    return refundOf(refund.value)
  }

  logger.error({ details: { orderId }, error: refund.error, event: LOG_EVENT.ORDER.REFUND })
  throw new AppError(refund.reason)
}

export const refundOrder = createServerFn({ method: "POST" })
  .middleware([authorized({ order: ["refund"] })])
  .validator((input: Order["refundOrder"]) => orderZodSchemas.refundOrder.parse(input))
  .handler(async ({ context: { auth }, data }) => {
    const refunded = await holdLock({
      id: data.orderId,
      lock: ORDER_REFUND_LOCK,
      run: () => createRefund({ actorId: auth.user.id, options: data }),
    })

    if (refunded.ok) {
      return refunded.value
    }

    throw refunded.error
  })

export const refundOrderMutation = mutationOptions({
  mutationFn: (data: Order["refundOrder"]) => refundOrder({ data }),
  mutationKey: ORDER_MUTATION_KEYS.REFUND,
})
