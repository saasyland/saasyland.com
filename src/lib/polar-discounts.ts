import { env } from "cloudflare:workers"

import { PolarClientError } from "@polar-sh/sdk"
import type { models } from "@polar-sh/sdk/2026-10"
import { mutationOptions, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import * as zod from "zod"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"
import {
  POLAR_BASIS_POINTS_PER_PERCENT,
  POLAR_DISCOUNT_CODE_MAX_LENGTH,
  POLAR_DISCOUNT_CODE_MIN_LENGTH,
  POLAR_DISCOUNT_DURATION,
  POLAR_DISCOUNT_SORTING,
  POLAR_DISCOUNT_STATUS,
  POLAR_DISCOUNT_TYPE,
  POLAR_PAGE_SIZE,
  POLAR_PRICE_CURRENCY,
  type PolarDiscountStatus,
} from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { fromMinorUnits, toMinorUnits } from "~/src/modules/_core/constants/currency"
import { AppError, ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { POLAR_READ } from "~/src/modules/order/order.constants"
import { moneyOf } from "~/src/modules/order/order.utils"

export const POLAR_DISCOUNT_PERCENT_RANGE = { MAX: 100, MIN: 1 } as const

export const POLAR_DISCOUNT_MINIMUM_AMOUNT = fromMinorUnits(1, DEFAULT_CURRENCY_CODE)

export const POLAR_DISCOUNT_VALIDATION = {
  AMOUNT_TOO_LOW: "amountTooLow",
  CODE_FORMAT: "codeFormat",
  CODE_TAKEN: "codeTaken",
  COUNT_INVALID: "countInvalid",
  NAME_REQUIRED: "nameRequired",
  PERCENT_RANGE: "percentRange",
} as const

const discountStatus = (discount: models.Discount, now: number): PolarDiscountStatus => {
  if (discount.ends_at !== null && Date.parse(discount.ends_at) <= now) {
    return POLAR_DISCOUNT_STATUS.EXPIRED
  }

  if (discount.max_redemptions !== null && discount.redemptions_count >= discount.max_redemptions) {
    return POLAR_DISCOUNT_STATUS.USED_UP
  }

  if (discount.starts_at !== null && Date.parse(discount.starts_at) > now) {
    return POLAR_DISCOUNT_STATUS.SCHEDULED
  }

  return POLAR_DISCOUNT_STATUS.ACTIVE
}

const discountAmount = (discount: models.Discount) => {
  if ("basis_points" in discount) {
    return { percent: discount.basis_points / POLAR_BASIS_POINTS_PER_PERCENT, type: POLAR_DISCOUNT_TYPE.PERCENTAGE }
  }

  return {
    amounts: Object.entries(discount.amounts).map(([currency, amount]) => moneyOf(amount, currency)),
    type: POLAR_DISCOUNT_TYPE.FIXED,
  }
}

const discountCode = (discount: models.Discount, code: string, now: number) => ({
  amount: discountAmount(discount),
  code,
  duration: discount.duration,
  ...("duration_in_months" in discount && { months: discount.duration_in_months }),
  ...(discount.ends_at !== null && { endsAt: discount.ends_at }),
  id: discount.id,
  ...(discount.max_redemptions !== null && { maxRedemptions: discount.max_redemptions }),
  name: discount.name,
  products: discount.products.map(({ name }) => name),
  redemptions: discount.redemptions_count,
  status: discountStatus(discount, now),
})

const readDiscountCodes = async () => {
  try {
    const discounts = await Array.fromAsync(
      polar.discounts.iterList({
        limit: POLAR_PAGE_SIZE,
        organization_id: env.POLAR_ORGANIZATION_ID,
        sorting: [POLAR_DISCOUNT_SORTING.NAME],
      }),
    )
    const now = Date.now()

    return {
      discounts: discounts.flatMap((discount) => (discount.code === null ? [] : [discountCode(discount, discount.code, now)])),
      read: POLAR_READ.AVAILABLE,
    }
  } catch (error) {
    console.error("[polar] the discount codes could not be read", error)

    return { discounts: [], read: POLAR_READ.UNAVAILABLE }
  }
}

export const getPolarDiscounts = createServerFn({ method: "GET" })
  .middleware([authorized({ product: ["read"] })])
  .handler(() => readDiscountCodes())

export const POLAR_DISCOUNTS_QUERY_KEY = ["polar", "getPolarDiscounts"]

export const polarDiscountsQuery = queryOptions({
  queryFn: () => getPolarDiscounts(),
  queryKey: POLAR_DISCOUNTS_QUERY_KEY,
})

export type PolarDiscountCodes = Awaited<ReturnType<typeof getPolarDiscounts>>

export type PolarDiscountCode = PolarDiscountCodes["discounts"][number]

const countSchema = zod.int(POLAR_DISCOUNT_VALIDATION.COUNT_INVALID).positive(POLAR_DISCOUNT_VALIDATION.COUNT_INVALID)

export const polarDiscountCodeSchema = zod
  .string()
  .trim()
  .min(POLAR_DISCOUNT_CODE_MIN_LENGTH, POLAR_DISCOUNT_VALIDATION.CODE_FORMAT)
  .max(POLAR_DISCOUNT_CODE_MAX_LENGTH, POLAR_DISCOUNT_VALIDATION.CODE_FORMAT)
  .regex(/^[\dA-Za-z]+$/u, POLAR_DISCOUNT_VALIDATION.CODE_FORMAT)

const isPercent = (amount: number): boolean =>
  Number.isInteger(amount) && amount >= POLAR_DISCOUNT_PERCENT_RANGE.MIN && amount <= POLAR_DISCOUNT_PERCENT_RANGE.MAX

export const polarDiscountZodSchemas = {
  createDiscount: zod
    .object({
      amount: zod.number().or(zod.nan()),
      amountType: zod.enum(POLAR_DISCOUNT_TYPE),
      code: polarDiscountCodeSchema,
      duration: zod.enum(POLAR_DISCOUNT_DURATION),
      endsAt: zod.iso.datetime({ offset: true }).optional(),
      maxRedemptions: countSchema.optional(),
      months: countSchema.optional(),
      name: zod.string().trim().nonempty(POLAR_DISCOUNT_VALIDATION.NAME_REQUIRED),
    })
    .superRefine(({ amount, amountType, duration, months }, context) => {
      if (amountType === POLAR_DISCOUNT_TYPE.PERCENTAGE && !isPercent(amount)) {
        context.addIssue({ code: "custom", message: POLAR_DISCOUNT_VALIDATION.PERCENT_RANGE, path: ["amount"] })
      }
      if (amountType === POLAR_DISCOUNT_TYPE.FIXED && (Number.isNaN(amount) || amount < POLAR_DISCOUNT_MINIMUM_AMOUNT)) {
        context.addIssue({ code: "custom", message: POLAR_DISCOUNT_VALIDATION.AMOUNT_TOO_LOW, path: ["amount"] })
      }
      if (duration === POLAR_DISCOUNT_DURATION.REPEATING && months === undefined) {
        context.addIssue({ code: "custom", message: POLAR_DISCOUNT_VALIDATION.COUNT_INVALID, path: ["months"] })
      }
    }),
  deleteDiscount: zod.object({ discountId: zod.string().trim().nonempty() }),
}

export interface PolarDiscounts {
  readonly createDiscount: zod.input<typeof polarDiscountZodSchemas.createDiscount>
  readonly deleteDiscount: zod.input<typeof polarDiscountZodSchemas.deleteDiscount>
}

type DiscountTerms = zod.output<typeof polarDiscountZodSchemas.createDiscount>

const polarAmount = ({
  amount,
  amountType,
}: DiscountTerms):
  | Pick<models.DiscountFixedCreate, "amounts" | "type">
  | Pick<models.DiscountPercentageCreate, "basis_points" | "type"> => {
  if (amountType === POLAR_DISCOUNT_TYPE.PERCENTAGE) {
    return { basis_points: amount * POLAR_BASIS_POINTS_PER_PERCENT, type: amountType }
  }

  return { amounts: { [POLAR_PRICE_CURRENCY]: toMinorUnits(amount, DEFAULT_CURRENCY_CODE) }, type: amountType }
}

const rethrowPolarError = (error: unknown): never => {
  if (error instanceof PolarClientError && error.statusCode === HTTP_STATUS.NOT_FOUND) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  throw error
}

export const createPolarDiscount = createServerFn({ method: "POST" })
  .middleware([authorized({ product: ["create"] })])
  .validator((input: PolarDiscounts["createDiscount"]) => polarDiscountZodSchemas.createDiscount.parse(input))
  .handler(async ({ data }) => {
    const discount = await polar.discounts.create({
      ...polarAmount(data),
      code: data.code,
      duration: data.duration,
      ...(data.months !== undefined && { duration_in_months: data.months }),
      ...(data.endsAt !== undefined && { ends_at: data.endsAt }),
      ...(data.maxRedemptions !== undefined && { max_redemptions: data.maxRedemptions }),
      name: data.name,
    })

    return { id: discount.id }
  })

export const deletePolarDiscount = createServerFn({ method: "POST" })
  .middleware([authorized({ product: ["delete"] })])
  .validator((input: PolarDiscounts["deleteDiscount"]) => polarDiscountZodSchemas.deleteDiscount.parse(input))
  .handler(async ({ data: { discountId } }) => {
    await polar.discounts.delete(discountId).catch(rethrowPolarError)

    return { id: discountId }
  })

const POLAR_DISCOUNT_MUTATION_KEYS = {
  CREATE: ["polar", "createPolarDiscount"],
  DELETE: ["polar", "deletePolarDiscount"],
} as const

export const createPolarDiscountMutation = mutationOptions({
  mutationFn: (data: PolarDiscounts["createDiscount"]) => createPolarDiscount({ data }),
  mutationKey: POLAR_DISCOUNT_MUTATION_KEYS.CREATE,
})

export const deletePolarDiscountMutation = mutationOptions({
  mutationFn: (data: PolarDiscounts["deleteDiscount"]) => deletePolarDiscount({ data }),
  mutationKey: POLAR_DISCOUNT_MUTATION_KEYS.DELETE,
})
