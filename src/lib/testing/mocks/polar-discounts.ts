import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Testing } from "~/src/modules/_core/types/testing"
import { polarDoubleZodSchemas } from "~/src/modules/_core/zod/polar-double"

import { polarDiscountFrom } from "~/src/lib/testing/lib/polar"
import { invalid, missing, notFound, readsBody, readsQuery, resourceId, respond, respondPage } from "~/src/lib/testing/mocks/polar-http"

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

const polarDiscountAmount = ({ amount, discount }: { readonly amount: number; readonly discount: models.Discount }): number => {
  if ("basis_points" in discount) {
    return Math.floor((amount * discount.basis_points) / BASIS_POINTS_PER_WHOLE)
  }

  return Math.min(amount, discount.amounts[POLAR.PRICE.CURRENCY] ?? 0)
}

export const discountedPolarCheckout = ({
  checkout,
  code,
}: {
  readonly checkout: models.Checkout
  readonly code: string
}): models.Checkout => {
  if (checkout.allow_discount_codes) {
    const discount = polarDiscountByCode(code) ?? missing({ id: code, kind: "discount with code" })
    const discountAmount = polarDiscountAmount({ amount: checkout.amount, discount })

    return {
      ...checkout,
      discount_amount: discountAmount,
      discount_id: discount.id,
      net_amount: checkout.amount - discountAmount,
      total_amount: checkout.amount - discountAmount,
    }
  }

  throw new Error(`Polar refuses discount code ${code}: checkout ${checkout.id} does not allow discount codes`)
}

export const orderDiscount = (checkout: models.Checkout): Partial<models.Order> => {
  if (checkout.discount_id) {
    const discount = polarDiscountOf(checkout.discount_id) ?? missing({ id: checkout.discount_id, kind: "discount" })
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

  return {}
}

export const resetPolarDiscounts = (): void => {
  discounts.clear()
}

const listDiscounts = readsQuery({
  answer: ({ data: { limit, page } }) => {
    const items = [...discounts.values()].toSorted((first, second) => first.name.localeCompare(second.name))

    return respondPage({ items, limit, page })
  },

  schema: polarDoubleZodSchemas.discountsQuery,
})

const createDiscount = readsBody({
  answer: ({ data }) => {
    const taken = [...discounts.values()].some(({ code }) => code?.toLowerCase() === data.code.toLowerCase())
    if (taken) {
      return invalid({ issues: `the code ${data.code} is taken`, location: "body" })
    }

    const discount = polarDiscountFrom({ body: data, organizationId: env.POLAR_ORGANIZATION_ID })
    discounts.set(discount.id, discount)

    return respond({ body: discount, status: HTTP.STATUS.CREATED })
  },

  schema: polarDoubleZodSchemas.discountCreate,
})

const deleteDiscount = ({ match }: Testing["endpointCall"]) => {
  if (discounts.delete(resourceId(match))) {
    return Promise.resolve(new Response(undefined, { status: HTTP.STATUS.NO_CONTENT }))
  }

  return Promise.resolve(notFound())
}

export const POLAR_DISCOUNT_ENDPOINTS: readonly Testing["endpoint"][] = [
  {
    method: HTTP.METHOD.GET,
    pattern: new URLPattern({ pathname: POLAR_DISCOUNTS_API.DISCOUNTS }),
    respond: listDiscounts,
    scope: POLAR.SCOPE.DISCOUNTS,
  },
  {
    method: HTTP.METHOD.POST,
    pattern: new URLPattern({ pathname: POLAR_DISCOUNTS_API.DISCOUNTS }),
    respond: createDiscount,
    scope: POLAR.SCOPE.DISCOUNTS_WRITE,
  },
  {
    method: HTTP.METHOD.DELETE,
    pattern: new URLPattern({ pathname: POLAR_DISCOUNTS_API.DISCOUNT }),
    respond: deleteDiscount,
    scope: POLAR.SCOPE.DISCOUNTS_WRITE,
  },
]
