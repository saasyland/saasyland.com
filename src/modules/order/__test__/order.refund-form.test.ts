import { describe, expect, it } from "vite-plus/test"

import { POLAR_REFUND_REASON } from "~/src/integrations/polar/polar.constants"

import { ORDER_REFUND_COMMENT_MAX_LENGTH, ORDER_REFUND_VALIDATION } from "~/src/modules/order/order.constants"
import { newRefund, refundErrors, refundTerms } from "~/src/modules/order/order.refund-form"

const ORDER = { locale: "de-DE", refundable: { amount: 1189.5, currency: "EUR" } } as const
const REFUND = newRefund(ORDER)

describe("newRefund", () => {
  it("starts with everything left to refund, written as the locale writes it, at the customer's request and without a note", () => {
    expect(REFUND).toStrictEqual({ amount: "1.189,50\u{A0}€", comment: "", reason: POLAR_REFUND_REASON.CUSTOMER_REQUEST })
  })
})

describe("refundTerms", () => {
  it("reads the amount as the locale writes it and leaves out a blank note", () => {
    expect(refundTerms({ refundForm: { ...REFUND, amount: "20,50", comment: "  " }, ...ORDER })).toStrictEqual({
      amount: 20.5,
      reason: POLAR_REFUND_REASON.CUSTOMER_REQUEST,
    })
  })

  it("keeps the note the admin wrote", () => {
    expect(refundTerms({ refundForm: { ...REFUND, comment: "Asked by email" }, ...ORDER })).toMatchObject({
      amount: ORDER.refundable.amount,
      comment: "Asked by email",
    })
  })
})

describe("refundErrors", () => {
  it("accepts everything that is left to refund", () => {
    expect(refundErrors({ refundForm: REFUND, ...ORDER })).toStrictEqual({})
  })

  it.each(["", "0", "-5", "1.189,51"])("refuses the amount %j", (amount) => {
    expect(refundErrors({ refundForm: { ...REFUND, amount }, ...ORDER })).toStrictEqual({
      amount: ORDER_REFUND_VALIDATION.AMOUNT_RANGE,
    })
  })

  it("refuses a note that is too long", () => {
    const comment = "x".repeat(ORDER_REFUND_COMMENT_MAX_LENGTH + 1)

    expect(refundErrors({ refundForm: { ...REFUND, comment }, ...ORDER })).toStrictEqual({
      comment: ORDER_REFUND_VALIDATION.COMMENT_TOO_LONG,
    })
  })
})
