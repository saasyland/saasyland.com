import { type NumberFormatOptions, NumberFormatter, NumberParser } from "@internationalized/number"

import { POLAR_REFUND_REASON } from "~/src/integrations/polar/polar.constants"

import { ORDER_REFUND_VALIDATION } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"

export interface RefundForm {
  amount: string
  comment: string
  reason: Order["refundOrder"]["reason"]
}

interface RefundableOrder {
  readonly locale: string
  readonly refundable: Order["money"]
}

interface FilledRefund extends RefundableOrder {
  readonly refundForm: RefundForm
}

type RefundTerms = Omit<Order["refundOrder"], "idempotencyKey" | "orderId">

const amountFormat = ({ currency }: Order["money"]): NumberFormatOptions => ({ currency, style: "currency" })

export const newRefund = ({ locale, refundable }: RefundableOrder): RefundForm => ({
  amount: new NumberFormatter(locale, amountFormat(refundable)).format(refundable.amount),
  comment: "",
  reason: POLAR_REFUND_REASON.CUSTOMER_REQUEST,
})

export const refundTerms = ({ locale, refundForm: { amount, comment, reason }, refundable }: FilledRefund): RefundTerms => ({
  amount: new NumberParser(locale, amountFormat(refundable)).parse(amount),
  ...(comment.trim() !== "" && { comment }),
  reason,
})

export const refundErrors = (refund: FilledRefund): Record<string, string> => {
  const { refundOrder } = orderZodSchemas
  const amount = refundOrder.shape.amount.max(refund.refundable.amount, ORDER_REFUND_VALIDATION.AMOUNT_RANGE)
  const { error } = refundOrder.omit({ idempotencyKey: true, orderId: true }).extend({ amount }).safeParse(refundTerms(refund))

  return Object.fromEntries((error?.issues ?? []).map(({ message, path: [field] }) => [String(field), message]))
}
