import { describe, expect, it } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { fieldErrorsOf } from "~/src/integrations/tanstack-form/form.fields"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TESTING } from "~/src/modules/_core/constants/testing"
import { ORDER } from "~/src/modules/order/order.constants"
import { newRefund, refundTerms } from "~/src/modules/order/order.form"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"

const REFUNDABLE_ORDER = { locale: I18N.SUPPORTED_LOCALE.DE_DE, refundable: { amount: 1189.5, currency: TESTING.CURRENCY.EURO } } as const
const REFUND = newRefund(REFUNDABLE_ORDER)

const errorsOf = (refundForm: Order["refundForm"]) =>
  fieldErrorsOf(orderZodSchemas.refundTerms(REFUNDABLE_ORDER.refundable.amount).safeParse(refundTerms({ refundForm, ...REFUNDABLE_ORDER })))
    .fields

describe(newRefund, () => {
  it("starts with everything left to refund, written as the locale writes it, at the customer's request and without a note", () => {
    expect(REFUND).toStrictEqual({ amount: "1.189,50\u{A0}€", comment: "", reason: POLAR.REFUND.REASON.CUSTOMER_REQUEST })
  })
})

describe(refundTerms, () => {
  it("reads the amount as the locale writes it and leaves out a blank note", () => {
    expect(refundTerms({ refundForm: { ...REFUND, amount: "20,50", comment: "  " }, ...REFUNDABLE_ORDER })).toStrictEqual({
      amount: 20.5,
      reason: POLAR.REFUND.REASON.CUSTOMER_REQUEST,
    })
  })

  it("keeps the note the admin wrote", () => {
    expect(refundTerms({ refundForm: { ...REFUND, comment: "Asked by email" }, ...REFUNDABLE_ORDER })).toMatchObject({
      amount: REFUNDABLE_ORDER.refundable.amount,
      comment: "Asked by email",
    })
  })
})

describe("the check of the refund form", () => {
  it("accepts everything that is left to refund", () => {
    expect(errorsOf(REFUND)).toStrictEqual({})
  })

  it.each(["", "0", "-5", "1.189,51"])("refuses the amount %j", (amount) => {
    expect(errorsOf({ ...REFUND, amount })).toStrictEqual({ amount: ORDER.REFUND.VALIDATION.AMOUNT_RANGE })
  })

  it("refuses a note that is too long", () => {
    expect(errorsOf({ ...REFUND, comment: "x".repeat(ORDER.REFUND.COMMENT_MAX_LENGTH + 1) })).toStrictEqual({
      comment: ORDER.REFUND.VALIDATION.COMMENT_TOO_LONG,
    })
  })
})
