import { describe, expect, it } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { discountTerms, newDiscount } from "~/src/integrations/polar/polar.form"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { polarZodSchemas } from "~/src/integrations/polar/polar.zod"
import { fieldErrorsOf } from "~/src/integrations/tanstack-form/form.fields"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

const SPRING: Polar["discountForm"] = { ...newDiscount(), amount: "15", code: "SPRING", name: "Spring sale" }

const READER = { locale: I18N.DEFAULT_LOCALE, timeZone: I18N.DEFAULT_TIMEZONE }

const errorsOf = (discountForm: Polar["discountForm"]) =>
  fieldErrorsOf(polarZodSchemas.newDiscount(["Spring"]).safeParse(discountTerms({ discountForm, ...READER }))).fields

describe(discountTerms, () => {
  it("leaves out what the form leaves empty, and the server trims the texts", () => {
    const terms = discountTerms({ discountForm: { ...SPRING, code: " SPRING ", name: " Spring sale " }, ...READER })

    expect(polarZodSchemas.createDiscount.parse(terms)).toStrictEqual({
      amount: 15,
      amountType: POLAR.DISCOUNT.TYPE.PERCENTAGE,
      code: "SPRING",
      duration: POLAR.DISCOUNT.DURATION.ONCE,
      name: "Spring sale",
    })
  })

  it("reads the amount as the reader's locale writes it and ends the last day at midnight in their time zone", () => {
    expect(
      discountTerms({
        discountForm: {
          ...SPRING,
          amount: "1.012,50 $",
          amountType: POLAR.DISCOUNT.TYPE.FIXED,
          duration: POLAR.DISCOUNT.DURATION.REPEATING,
          endsOn: "2026-12-31",
          maxRedemptions: "100",
          months: "6",
        },
        locale: I18N.SUPPORTED_LOCALE.DE_DE,
        timeZone: "Europe/Warsaw",
      }),
    ).toStrictEqual({
      amount: 1012.5,
      amountType: POLAR.DISCOUNT.TYPE.FIXED,
      code: "SPRING",
      duration: POLAR.DISCOUNT.DURATION.REPEATING,
      endsAt: "2026-12-31T22:59:59.999Z",
      maxRedemptions: 100,
      months: 6,
      name: "Spring sale",
    })
  })

  it.each([
    { amount: 12, text: "12" },
    { amount: 12, text: "$12.00" },
    { amount: 12.5, text: "$12.50" },
    { amount: 1000, text: "$1,000.00" },
  ])("reads a fixed discount of $text as $amount", ({ amount, text }) => {
    expect(discountTerms({ discountForm: { ...SPRING, amount: text, amountType: POLAR.DISCOUNT.TYPE.FIXED }, ...READER })).toMatchObject({
      amount,
    })
  })

  it("leaves out the months of a discount that no longer repeats", () => {
    expect(discountTerms({ discountForm: { ...SPRING, months: "6" }, ...READER })).not.toHaveProperty("months")
  })
})

describe("the check of the discount form", () => {
  it("refuses a code another discount uses in any case, together with the form's other mistakes", () => {
    expect(errorsOf({ ...SPRING, code: "sPRING", maxRedemptions: "1.5", name: " " })).toStrictEqual({
      code: POLAR.DISCOUNT.VALIDATION.CODE_TAKEN,
      maxRedemptions: POLAR.DISCOUNT.VALIDATION.COUNT_INVALID,
      name: POLAR.DISCOUNT.VALIDATION.NAME_REQUIRED,
    })
  })

  it("asks for an amount and for the months of a repeating discount", () => {
    expect(errorsOf({ ...SPRING, amount: "", code: "SUMMER", duration: POLAR.DISCOUNT.DURATION.REPEATING })).toStrictEqual({
      amount: POLAR.DISCOUNT.VALIDATION.PERCENT_RANGE,
      months: POLAR.DISCOUNT.VALIDATION.COUNT_INVALID,
    })
  })

  it("accepts a code that no discount uses", () => {
    expect(errorsOf({ ...SPRING, code: "SUMMER" })).toStrictEqual({})
  })
})
