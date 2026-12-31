import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { readPriceSnapshot, storePriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { regionalCountries } from "~/src/integrations/polar/polar.utils"
import { polarZodSchemas } from "~/src/integrations/polar/polar.zod"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

const productPrice = ({ id, prices }: models.Product): Polar["priceSnapshotInput"]["products"] => {
  const currentPrices = prices.filter((price) => !price.is_archived)
  const fixedPrice = currentPrices.find((price) => price.amount_type === POLAR.PRICE.TYPE.FIXED)

  if (fixedPrice) {
    return [{ amount: fixedPrice.price_amount, currency: fixedPrice.price_currency, id }]
  }

  return []
}

const regionalDiscount = (discount: models.Discount): Polar["priceSnapshotInput"]["regionalDiscounts"] => {
  const countries = regionalCountries(discount)

  if (countries && "basis_points" in discount) {
    const knownCountries = countries.flatMap((country) => fieldsZodSchemas.countryCode.safeParse(country).data ?? [])
    const productIds = discount.products.map(({ id }) => id)

    return [{ basisPoints: discount.basis_points, countries: knownCountries, productIds }]
  }

  return []
}

const readPolarPrices = async (): Promise<Polar["priceSnapshot"]> => {
  const query = { limit: POLAR.PAGE_SIZE, organization_id: env.POLAR_ORGANIZATION_ID }
  const options = { timeout: POLAR.REQUEST_TIMEOUT_SECONDS }

  const [listedProducts, listedDiscounts] = await Promise.all([
    Array.fromAsync(polar.products.iterList({ ...query, is_archived: false, sorting: [POLAR.PRODUCT.SORTING.NAME] }, options)),
    Array.fromAsync(polar.discounts.iterList({ ...query, sorting: [POLAR.DISCOUNT.SORTING.NAME] }, options)),
  ])

  const products = listedProducts.flatMap((product) => productPrice(product))
  const regionalDiscounts = listedDiscounts.flatMap((discount) => regionalDiscount(discount))

  return polarZodSchemas.priceSnapshot.parse({ products, regionalDiscounts })
}

export const refreshPriceSnapshot = async (): Promise<Polar["priceSnapshot"]> => {
  const snapshot = await readPolarPrices()
  await storePriceSnapshot(snapshot)

  return snapshot
}

export const readOrFetchPriceSnapshot = async (): Promise<Polar["priceSnapshot"]> => {
  const stored = await attemptAsync(readPriceSnapshot)

  if (stored.ok) {
    return stored.value ?? readPolarPrices()
  }

  logger.error({ error: stored.error, event: LOG_EVENT.POLAR.PRICE_SNAPSHOT })

  return readPolarPrices()
}
