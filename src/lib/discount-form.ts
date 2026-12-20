import { parseDate } from "@internationalized/date"
import { NumberParser } from "@internationalized/number"
import * as zod from "zod"

import { POLAR_DISCOUNT_DURATION, POLAR_DISCOUNT_TYPE, POLAR_DISCOUNT_VALIDATION } from "~/src/integrations/polar/polar.constants"
import { type PolarDiscounts, polarDiscountCodeSchema, polarDiscountZodSchemas } from "~/src/integrations/polar/polar.discounts"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"

const AMOUNT_INPUT_FORMATS = {
  [POLAR_DISCOUNT_TYPE.FIXED]: { currency: DEFAULT_CURRENCY_CODE, style: "currency" },
  [POLAR_DISCOUNT_TYPE.PERCENTAGE]: { maximumFractionDigits: 0 },
} as const

const LAST_MOMENT_OF_DAY_MS = 1

const endOfDay = ({ date, timeZone }: { readonly date: string; readonly timeZone: string }): string =>
  new Date(parseDate(date).add({ days: 1 }).toDate(timeZone).getTime() - LAST_MOMENT_OF_DAY_MS).toISOString()

export const polarDiscountFormSchema = ({
  locale,
  takenCodes,
  timeZone,
}: {
  readonly locale: string
  readonly takenCodes: readonly string[]
  readonly timeZone: string
}) => {
  const taken = new Set(takenCodes.map((code) => code.toLowerCase()))

  return zod
    .object({
      amount: zod.string(),
      amountType: zod.enum(POLAR_DISCOUNT_TYPE),
      code: zod.string(),
      duration: zod.enum(POLAR_DISCOUNT_DURATION),
      endsOn: zod.string(),
      maxRedemptions: zod.string(),
      months: zod.string(),
      name: zod.string(),
    })
    .transform(({ amount, endsOn, maxRedemptions, months, ...discount }): PolarDiscounts["createDiscount"] => ({
      ...discount,
      amount: new NumberParser(locale, AMOUNT_INPUT_FORMATS[discount.amountType]).parse(amount),
      ...(endsOn !== "" && { endsAt: endOfDay({ date: endsOn, timeZone }) }),
      ...(maxRedemptions !== "" && { maxRedemptions: Number(maxRedemptions) }),
      ...(discount.duration === POLAR_DISCOUNT_DURATION.REPEATING && months !== "" && { months: Number(months) }),
    }))
    .pipe(
      polarDiscountZodSchemas.createDiscount.safeExtend({
        code: polarDiscountCodeSchema.refine((code) => !taken.has(code.toLowerCase()), { error: POLAR_DISCOUNT_VALIDATION.CODE_TAKEN }),
      }),
    )
}

export type PolarDiscountFormValues = zod.input<ReturnType<typeof polarDiscountFormSchema>>
