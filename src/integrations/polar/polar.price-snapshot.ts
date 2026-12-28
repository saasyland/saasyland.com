import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { polarZodSchemas } from "~/src/integrations/polar/polar.zod"

export const storePriceSnapshot = async (snapshot: Polar["priceSnapshot"]): Promise<void> => {
  await env.CACHE.put(POLAR.PRICE.SNAPSHOT_KEY, JSON.stringify(snapshot))
}

export const readPriceSnapshot = async (): Promise<Polar["priceSnapshot"] | undefined> =>
  polarZodSchemas.priceSnapshot.safeParse(
    await env.CACHE.get(POLAR.PRICE.SNAPSHOT_KEY, { cacheTtl: POLAR.PRICE.SNAPSHOT_CACHE_SECONDS, type: "json" }),
  ).data

export const regionalDiscountFor = ({
  country = "",
  productId,
  snapshot,
}: {
  readonly country: string | undefined
  readonly productId: models.Product["id"]
  readonly snapshot: Polar["priceSnapshot"]
}): Polar["priceSnapshot"]["regionalDiscounts"][number] | undefined =>
  snapshot.regionalDiscounts.find(
    ({ countries, productIds }) => new Set<string>(countries).has(country) && (productIds.length === 0 || productIds.includes(productId)),
  )
