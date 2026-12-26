import { env } from "cloudflare:workers"

import * as zod from "zod"

import {
  POLAR_BASIS_POINTS_PER_WHOLE,
  POLAR_PRICE_SNAPSHOT_CACHE_SECONDS,
  POLAR_PRICE_SNAPSHOT_KEY,
} from "~/src/integrations/polar/polar.constants"

import { countryCodeField, currencyCodeField } from "~/src/modules/_core/utils/zod-fields"

const snapshotProductSchema = zod.object({ amount: zod.int().nonnegative(), currency: currencyCodeField, id: zod.string().nonempty() })

const snapshotDiscountSchema = zod.object({
  basisPoints: zod.int().positive().max(POLAR_BASIS_POINTS_PER_WHOLE),
  countries: zod.array(countryCodeField),
  productIds: zod.array(zod.string().nonempty()),
})

export const priceSnapshotSchema = zod.object({
  products: zod.array(snapshotProductSchema),
  regionalDiscounts: zod.array(snapshotDiscountSchema),
})

export type PriceSnapshot = zod.output<typeof priceSnapshotSchema>

export type PriceSnapshotInput = zod.input<typeof priceSnapshotSchema>

export type RegionalDiscount = PriceSnapshot["regionalDiscounts"][number]

export const storePriceSnapshot = async (snapshot: PriceSnapshot): Promise<void> => {
  await env.CACHE.put(POLAR_PRICE_SNAPSHOT_KEY, JSON.stringify(snapshot))
}

export const readPriceSnapshot = async (): Promise<PriceSnapshot | undefined> =>
  priceSnapshotSchema.safeParse(
    await env.CACHE.get(POLAR_PRICE_SNAPSHOT_KEY, { cacheTtl: POLAR_PRICE_SNAPSHOT_CACHE_SECONDS, type: "json" }),
  ).data

export const regionalDiscountFor = ({
  country = "",
  productId,
  snapshot,
}: {
  readonly country: string | undefined
  readonly productId: string
  readonly snapshot: PriceSnapshot
}): RegionalDiscount | undefined =>
  snapshot.regionalDiscounts.find(
    ({ countries, productIds }) => new Set<string>(countries).has(country) && (productIds.length === 0 || productIds.includes(productId)),
  )
