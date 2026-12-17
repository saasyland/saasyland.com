import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { polarDiscountFrom } from "~/src/platform/testing/lib/polar"
import {
  type Endpoint,
  MAX_PAGE_SIZE,
  type RequestSchema,
  found,
  invalid,
  notFound,
  resourceId,
  respond,
} from "~/src/platform/testing/mocks/polar-http"

import {
  POLAR_DISCOUNT_CODE_MAX_LENGTH,
  POLAR_DISCOUNT_CODE_MIN_LENGTH,
  POLAR_DISCOUNT_DURATION,
  POLAR_DISCOUNT_SORTING,
  POLAR_DISCOUNT_TYPE,
  POLAR_PRICE_CURRENCY,
  POLAR_SCOPE,
} from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

export const POLAR_DISCOUNTS_API = {
  DISCOUNT: "/v1/discounts/:id",
  DISCOUNTS: "/v1/discounts/",
} as const

const discounts = new Map<string, models.Discount>()

export const seedPolarDiscount = (discount: models.Discount): void => {
  discounts.set(discount.id, discount)
}

export const polarDiscountOf = (id: string): models.Discount | undefined => discounts.get(id)

export const polarDiscountByCode = (code: string): models.Discount | undefined =>
  [...discounts.values()].find((discount) => discount.code?.toLowerCase() === code.toLowerCase())

const BASIS_POINTS_PER_WHOLE = 10_000

const polarDiscountAmount = (discount: models.Discount, amount: number): number => {
  if ("basis_points" in discount) {
    return Math.floor((amount * discount.basis_points) / BASIS_POINTS_PER_WHOLE)
  }

  return Math.min(amount, discount.amounts[POLAR_PRICE_CURRENCY] ?? 0)
}

export const discountedPolarCheckout = (checkout: models.Checkout, code: string): models.Checkout => {
  if (!checkout.allow_discount_codes) {
    throw new Error(`Polar refuses discount code ${code}: checkout ${checkout.id} does not allow discount codes`)
  }

  const discount = found(polarDiscountByCode(code), "discount with code", code)
  const discountAmount = polarDiscountAmount(discount, checkout.amount)

  return {
    ...checkout,
    discount_amount: discountAmount,
    discount_id: discount.id,
    net_amount: checkout.amount - discountAmount,
    total_amount: checkout.amount - discountAmount,
  }
}

export const orderDiscount = (checkout: models.Checkout): Partial<models.Order> => {
  if (checkout.discount_id === null) {
    return {}
  }

  const discount = found(polarDiscountOf(checkout.discount_id), "discount", checkout.discount_id)
  const net = checkout.amount - checkout.discount_amount

  return {
    discount,
    discount_amount: checkout.discount_amount,
    discount_id: discount.id,
    net_amount: net,
    refundable_amount: net,
    total_amount: net,
  }
}

export const resetPolarDiscounts = (): void => {
  discounts.clear()
}

const discountsQuerySchema = zod.strictObject({
  limit: zod.coerce.number().int().min(1).max(MAX_PAGE_SIZE),
  organization_id: zod.literal(env.POLAR_ORGANIZATION_ID),
  page: zod.coerce.number().int().min(1),
  sorting: zod.literal(POLAR_DISCOUNT_SORTING.NAME),
})

const discountCodeSchema = zod
  .string()
  .min(POLAR_DISCOUNT_CODE_MIN_LENGTH)
  .max(POLAR_DISCOUNT_CODE_MAX_LENGTH)
  .regex(/^[\dA-Za-z]+$/u)

const fixedAmountsSchema = zod.record(zod.literal(POLAR_PRICE_CURRENCY), zod.int().positive())

const discountCreateFields = {
  code: discountCodeSchema,
  duration: zod.enum(POLAR_DISCOUNT_DURATION),
  duration_in_months: zod.int().positive().optional(),
  ends_at: zod.iso.datetime({ offset: true }).optional(),
  max_redemptions: zod.int().positive().optional(),
  name: zod.string().min(1),
}

const discountCreateSchema = zod.union([
  zod.strictObject({
    ...discountCreateFields,
    basis_points: zod.int().min(1).max(10_000),
    type: zod.literal(POLAR_DISCOUNT_TYPE.PERCENTAGE),
  } satisfies RequestSchema<models.DiscountPercentageCreate>),
  zod.strictObject({
    ...discountCreateFields,
    amounts: fixedAmountsSchema,
    type: zod.literal(POLAR_DISCOUNT_TYPE.FIXED),
  } satisfies RequestSchema<models.DiscountFixedCreate>),
])

const listDiscounts = (request: Request) => {
  const query = discountsQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!query.success) {
    return invalid("query", zod.prettifyError(query.error))
  }

  const { limit, page } = query.data
  const items = [...discounts.values()].toSorted((first, second) => first.name.localeCompare(second.name))

  return respond(HTTP_STATUS.OK, {
    items: items.slice((page - 1) * limit, page * limit),
    pagination: { max_page: Math.max(1, Math.ceil(items.length / limit)), total_count: items.length },
  } satisfies models.ListResourceDiscount)
}

const createDiscount = async (request: Request) => {
  const body = discountCreateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid("body", zod.prettifyError(body.error))
  }

  const taken = [...discounts.values()].some(({ code }) => code?.toLowerCase() === body.data.code.toLowerCase())
  if (taken) {
    return invalid("body", `the code ${body.data.code} is taken`)
  }

  const discount = polarDiscountFrom(env.POLAR_ORGANIZATION_ID, body.data)
  discounts.set(discount.id, discount)

  return respond(HTTP_STATUS.CREATED, discount)
}

const deleteDiscount = (_request: Request, match: URLPatternResult) => {
  if (!discounts.delete(resourceId(match))) {
    return notFound()
  }

  return respond(HTTP_STATUS.NO_CONTENT)
}

export const POLAR_DISCOUNT_ENDPOINTS: readonly Endpoint[] = [
  {
    method: "GET",
    pattern: new URLPattern({ pathname: POLAR_DISCOUNTS_API.DISCOUNTS }),
    respond: listDiscounts,
    scope: POLAR_SCOPE.DISCOUNTS,
  },
  {
    method: "POST",
    pattern: new URLPattern({ pathname: POLAR_DISCOUNTS_API.DISCOUNTS }),
    respond: createDiscount,
    scope: POLAR_SCOPE.DISCOUNTS_WRITE,
  },
  {
    method: "DELETE",
    pattern: new URLPattern({ pathname: POLAR_DISCOUNTS_API.DISCOUNT }),
    respond: deleteDiscount,
    scope: POLAR_SCOPE.DISCOUNTS_WRITE,
  },
]
