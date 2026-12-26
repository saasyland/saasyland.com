import { describe, expect, it } from "vite-plus/test"

import { POLAR_DISCOUNT_DURATION, POLAR_DISCOUNT_TYPE, POLAR_DISCOUNT_VALIDATION } from "~/src/integrations/polar/polar.constants"
import { type PolarDiscountFormValues, polarDiscountFormSchema } from "~/src/integrations/polar/polar.discount-form"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

const SPRING: PolarDiscountFormValues = {
  amount: "15",
  amountType: POLAR_DISCOUNT_TYPE.PERCENTAGE,
  code: "SPRING",
  duration: POLAR_DISCOUNT_DURATION.ONCE,
  endsOn: "",
  maxRedemptions: "",
  months: "",
  name: "Spring sale",
}

const CONTEXT = { locale: I18N.DEFAULT_LOCALE, takenCodes: ["Spring"], timeZone: I18N.DEFAULT_TIMEZONE }

const problemsOf = (value: PolarDiscountFormValues) =>
  polarDiscountFormSchema(CONTEXT)
    .safeParse(value)
    .error?.issues.map(({ message, path }) => [path.join("."), message])

describe("polarDiscountFormSchema", () => {
  it("trims the texts and leaves out what the form leaves empty", () => {
    expect(
      polarDiscountFormSchema({ ...CONTEXT, takenCodes: [] }).parse({ ...SPRING, code: " SPRING ", name: " Spring sale " }),
    ).toStrictEqual({
      amount: 15,
      amountType: POLAR_DISCOUNT_TYPE.PERCENTAGE,
      code: "SPRING",
      duration: POLAR_DISCOUNT_DURATION.ONCE,
      name: "Spring sale",
    })
  })

  it("reads the amount as the reader's locale writes it and ends the last day at midnight in their time zone", () => {
    expect(
      polarDiscountFormSchema({ locale: "de-DE", takenCodes: [], timeZone: "Europe/Warsaw" }).parse({
        ...SPRING,
        amount: "1.012,50 $",
        amountType: POLAR_DISCOUNT_TYPE.FIXED,
        duration: POLAR_DISCOUNT_DURATION.REPEATING,
        endsOn: "2026-12-31",
        maxRedemptions: "100",
        months: "6",
      }),
    ).toStrictEqual({
      amount: 1012.5,
      amountType: POLAR_DISCOUNT_TYPE.FIXED,
      code: "SPRING",
      duration: POLAR_DISCOUNT_DURATION.REPEATING,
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
    expect(
      polarDiscountFormSchema({ ...CONTEXT, takenCodes: [] }).parse({ ...SPRING, amount: text, amountType: POLAR_DISCOUNT_TYPE.FIXED }),
    ).toMatchObject({ amount })
  })

  it("leaves out the months of a discount that no longer repeats", () => {
    expect(polarDiscountFormSchema({ ...CONTEXT, takenCodes: [] }).parse({ ...SPRING, months: "6" })).not.toHaveProperty("months")
  })

  it("refuses a code another discount uses in any case, together with the form's other mistakes", () => {
    expect(problemsOf({ ...SPRING, code: "sPRING", maxRedemptions: "1.5", name: " " })).toStrictEqual([
      ["code", POLAR_DISCOUNT_VALIDATION.CODE_TAKEN],
      ["maxRedemptions", POLAR_DISCOUNT_VALIDATION.COUNT_INVALID],
      ["name", POLAR_DISCOUNT_VALIDATION.NAME_REQUIRED],
    ])
  })

  it("asks for an amount and for the months of a repeating discount", () => {
    expect(problemsOf({ ...SPRING, amount: "", code: "SUMMER", duration: POLAR_DISCOUNT_DURATION.REPEATING })).toStrictEqual([
      ["amount", POLAR_DISCOUNT_VALIDATION.PERCENT_RANGE],
      ["months", POLAR_DISCOUNT_VALIDATION.COUNT_INVALID],
    ])
  })
})
