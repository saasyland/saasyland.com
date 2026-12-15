import { env } from "cloudflare:workers"

import * as zod from "zod"

import { POLAR_BASIS_POINTS_PER_WHOLE } from "~/src/integrations/polar/polar.constants"

import { countryCodeField, currencyCodeField } from "~/src/modules/_core/utils/zod-fields"

import { describeError, logError } from "~/src/lib/log"

const PRICE_SNAPSHOT_KEY = "polar:prices"

export const PRICE_SNAPSHOT_CACHE_SECONDS = 300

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

export const refreshPriceSnapshot = async (): Promise<PriceSnapshot> => {
  const { readPolarPrices } = await import("~/src/integrations/polar/polar.prices")
  const snapshot = priceSnapshotSchema.parse(await readPolarPrices())

  await env.CACHE.put(PRICE_SNAPSHOT_KEY, JSON.stringify(snapshot))

  return snapshot
}

const reportUnreadSnapshot = (error: unknown): undefined => {
  logError({ error: describeError(error), message: "the Polar price snapshot could not be read" })
}

export const readPriceSnapshot = async (): Promise<PriceSnapshot | undefined> => {
  const cached = priceSnapshotSchema.safeParse(
    await env.CACHE.get(PRICE_SNAPSHOT_KEY, { cacheTtl: PRICE_SNAPSHOT_CACHE_SECONDS, type: "json" }),
  ).data

  return cached ?? refreshPriceSnapshot().catch(reportUnreadSnapshot)
}

export const regionalDiscountFor = (
  snapshot: PriceSnapshot,
  { country, productId }: { readonly country: string | undefined; readonly productId: string },
): RegionalDiscount | undefined =>
  snapshot.regionalDiscounts.find(
    ({ countries, productIds }) =>
      countries.some((code) => code === country) && (productIds.length === 0 || productIds.includes(productId)),
  )
