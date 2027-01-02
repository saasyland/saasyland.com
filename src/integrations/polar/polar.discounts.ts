import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { mutationOptions, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import type * as zod from "zod"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { askPolar } from "~/src/integrations/polar/polar.errors"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { polarZodSchemas } from "~/src/integrations/polar/polar.zod"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { moneyOf } from "~/src/modules/order/order.server"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

const discountStatus = ({ discount, now }: { readonly discount: models.Discount; readonly now: number }): Polar["discountStatus"] => {
  if (discount.ends_at && Date.parse(discount.ends_at) <= now) {
    return POLAR.DISCOUNT.STATUS.EXPIRED
  }

  if (discount.redemptions_count >= (discount.max_redemptions ?? Infinity)) {
    return POLAR.DISCOUNT.STATUS.USED_UP
  }

  if (discount.starts_at && Date.parse(discount.starts_at) > now) {
    return POLAR.DISCOUNT.STATUS.SCHEDULED
  }

  return POLAR.DISCOUNT.STATUS.ACTIVE
}

const discountAmount = (discount: models.Discount) => {
  if ("basis_points" in discount) {
    return { percent: discount.basis_points / POLAR.BASIS_POINTS.PER_PERCENT, type: POLAR.DISCOUNT.TYPE.PERCENTAGE }
  }

  return {
    amounts: Object.entries(discount.amounts).map(([currency, amount]) => moneyOf({ code: currency, minorUnits: amount })),
    type: POLAR.DISCOUNT.TYPE.FIXED,
  }
}

const discountCode = ({ code, discount, now }: { readonly code: string; readonly discount: models.Discount; readonly now: number }) => ({
  amount: discountAmount(discount),
  code,
  duration: discount.duration,
  ...("duration_in_months" in discount && { months: discount.duration_in_months }),
  ...(discount.ends_at && { endsAt: discount.ends_at }),
  id: discount.id,
  ...(typeof discount.max_redemptions === "number" && { maxRedemptions: discount.max_redemptions }),
  name: discount.name,
  products: discount.products.map(({ name }) => name),
  redemptions: discount.redemptions_count,
  status: discountStatus({ discount, now }),
})

const readDiscountCodes = async () => {
  const listed = await attemptAsync(() =>
    Array.fromAsync(
      polar.discounts.iterList({
        limit: POLAR.PAGE_SIZE,
        organization_id: env.POLAR_ORGANIZATION_ID,
        sorting: [POLAR.DISCOUNT.SORTING.NAME],
      }),
    ),
  )

  if (listed.ok) {
    const now = Date.now()

    return {
      discounts: listed.value.flatMap((discount) => (discount.code ? [discountCode({ code: discount.code, discount, now })] : [])),
      outcome: READ_OUTCOME.READY,
    }
  }

  logger.error({ error: listed.error, event: LOG_EVENT.POLAR.DISCOUNTS })

  return { discounts: [], outcome: READ_OUTCOME.UNAVAILABLE }
}

export const getPolarDiscounts = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ product: ["read"] })])
  .handler(() => readDiscountCodes())

export const polarDiscountsQuery = queryOptions({
  queryFn: () => getPolarDiscounts(),
  queryKey: POLAR.DISCOUNT.QUERY_KEY,
})

const polarAmount = ({
  amount,
  amountType,
}: zod.output<typeof polarZodSchemas.createDiscount>):
  | Pick<models.DiscountFixedCreate, "amounts" | "type">
  | Pick<models.DiscountPercentageCreate, "basis_points" | "type"> => {
  if (amountType === POLAR.DISCOUNT.TYPE.PERCENTAGE) {
    return { basis_points: amount * POLAR.BASIS_POINTS.PER_PERCENT, type: amountType }
  }

  return { amounts: { [POLAR.PRICE.CURRENCY]: toMinorUnits({ amount, currency: DEFAULT_CURRENCY.CODE }) }, type: amountType }
}

export const createPolarDiscount = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ product: ["create"] })])
  .validator((input: Polar["createDiscount"]) => polarZodSchemas.createDiscount.parse(input))
  .handler(async ({ data }) => {
    const discount = await polar.discounts.create({
      ...polarAmount(data),
      code: data.code,
      duration: data.duration,
      ...(typeof data.months === "number" && { duration_in_months: data.months }),
      ...(data.endsAt && { ends_at: data.endsAt }),
      ...(typeof data.maxRedemptions === "number" && { max_redemptions: data.maxRedemptions }),
      name: data.name,
    })

    return { id: discount.id }
  })

export const deletePolarDiscount = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ product: ["delete"] })])
  .validator((input: Polar["deleteDiscount"]) => polarZodSchemas.deleteDiscount.parse(input))
  .handler(async ({ data: { discountId } }) => {
    await askPolar(() => polar.discounts.delete(discountId))

    return { id: discountId }
  })

export const createPolarDiscountMutation = mutationOptions({
  mutationFn: (data: Polar["createDiscount"]) => createPolarDiscount({ data }),
  mutationKey: POLAR.DISCOUNT.MUTATION_KEYS.CREATE,
})

export const deletePolarDiscountMutation = mutationOptions({
  mutationFn: (data: Polar["deleteDiscount"]) => deletePolarDiscount({ data }),
  mutationKey: POLAR.DISCOUNT.MUTATION_KEYS.DELETE,
})
