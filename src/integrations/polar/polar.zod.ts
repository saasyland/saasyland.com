import * as zod from "zod"

import { POLAR_SERVER } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

const count = zod.int(POLAR.DISCOUNT.VALIDATION.COUNT_INVALID).positive(POLAR.DISCOUNT.VALIDATION.COUNT_INVALID)

const discountCode = zod
  .string()
  .trim()
  .min(POLAR.DISCOUNT.CODE_MIN_LENGTH, POLAR.DISCOUNT.VALIDATION.CODE_FORMAT)
  .max(POLAR.DISCOUNT.CODE_MAX_LENGTH, POLAR.DISCOUNT.VALIDATION.CODE_FORMAT)
  .regex(/^[\dA-Za-z]+$/u, POLAR.DISCOUNT.VALIDATION.CODE_FORMAT)

const isPercent = (amount: number): boolean =>
  Number.isInteger(amount) && amount >= POLAR.DISCOUNT.PERCENT_RANGE.MIN && amount <= POLAR.DISCOUNT.PERCENT_RANGE.MAX

const createDiscount = zod
  .object({
    amount: zod.number().or(zod.nan()),
    amountType: zod.enum(POLAR.DISCOUNT.TYPE),
    code: discountCode,
    duration: zod.enum(POLAR.DISCOUNT.DURATION),
    endsAt: zod.iso.datetime({ offset: true }).optional(),
    maxRedemptions: count.optional(),
    months: count.optional(),
    name: zod.string().trim().nonempty(POLAR.DISCOUNT.VALIDATION.NAME_REQUIRED),
  })
  .superRefine(({ amount, amountType, duration, months }, context) => {
    if (amountType === POLAR.DISCOUNT.TYPE.PERCENTAGE && !isPercent(amount)) {
      context.addIssue({ code: "custom", message: POLAR.DISCOUNT.VALIDATION.PERCENT_RANGE, path: ["amount"] })
    }

    if (amountType === POLAR.DISCOUNT.TYPE.FIXED && (Number.isNaN(amount) || amount < POLAR.DISCOUNT.MINIMUM_AMOUNT)) {
      context.addIssue({ code: "custom", message: POLAR.DISCOUNT.VALIDATION.AMOUNT_TOO_LOW, path: ["amount"] })
    }

    if (duration === POLAR.DISCOUNT.DURATION.REPEATING && !Number.isInteger(months)) {
      context.addIssue({ code: "custom", message: POLAR.DISCOUNT.VALIDATION.COUNT_INVALID, path: ["months"] })
    }
  })

const deleteDiscount = zod.object({ discountId: zod.string().trim().nonempty() })

const newDiscount = (takenCodes: readonly string[]) => {
  const taken = new Set(takenCodes.map((code) => code.toLowerCase()))

  return createDiscount.safeExtend({
    code: discountCode.refine((code) => !taken.has(code.toLowerCase()), { error: POLAR.DISCOUNT.VALIDATION.CODE_TAKEN }),
  })
}

const description = zod.string().trim().nonempty()

const metadataText = zod.string()

const snapshotDiscount = zod.object({
  basisPoints: zod.int().positive().max(POLAR.BASIS_POINTS.PER_WHOLE),
  countries: zod.array(fieldsZodSchemas.countryCode),
  productIds: zod.array(zod.string().nonempty()),
})

const snapshotProduct = zod.object({
  amount: zod.int().nonnegative(),
  currency: fieldsZodSchemas.currencyCode,
  id: zod.string().nonempty(),
})

const priceSnapshot = zod.object({
  products: zod.array(snapshotProduct),
  regionalDiscounts: zod.array(snapshotDiscount),
})

const recurrence = zod.object({ count: zod.int().positive(), interval: zod.enum(POLAR.RECURRING_INTERVAL) })

const settingValue = zod.string().trim().nonempty()

const settings = zod.object({
  POLAR_ACCESS_TOKEN: settingValue,
  POLAR_ORGANIZATION_ID: settingValue,
  POLAR_PRODUCT_ID_AGENCY: settingValue,
  POLAR_PRODUCT_ID_COMPLETE: settingValue,
  POLAR_PRODUCT_ID_CORE: settingValue,
  POLAR_SERVER: zod.enum(POLAR_SERVER),
  POLAR_WEBHOOK_SECRET: settingValue,
})

export const polarZodSchemas = {
  createDiscount,
  deleteDiscount,
  description,
  metadataText,
  newDiscount,
  priceSnapshot,
  recurrence,
  settings,
}
