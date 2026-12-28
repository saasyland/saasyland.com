import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { readPriceSnapshot, storePriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { regionalCountries } from "~/src/integrations/polar/polar.utils"
import { polarZodSchemas } from "~/src/integrations/polar/polar.zod"

import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

const productPrice = ({ id, prices }: models.Product): Polar["priceSnapshotInput"]["products"] =>
  prices
    .flatMap((price) => {
      if (price.is_archived || price.amount_type !== POLAR.PRICE.TYPE.FIXED) {
        return []
      }

      return [{ amount: price.price_amount, currency: price.price_currency, id }]
    })
    .slice(0, 1)

const regionalDiscount = (discount: models.Discount): Polar["priceSnapshotInput"]["regionalDiscounts"] => {
  const countries = regionalCountries(discount)

  if (countries && "basis_points" in discount) {
    return [
      {
        basisPoints: discount.basis_points,
        countries: countries.flatMap((country) => fieldsZodSchemas.countryCode.safeParse(country).data ?? []),
        productIds: discount.products.map(({ id }) => id),
      },
    ]
  }

  return []
}

const readPolarPrices = async (): Promise<Polar["priceSnapshot"]> => {
  const query = { limit: POLAR.PAGE_SIZE, organization_id: env.POLAR_ORGANIZATION_ID }
  const options = { timeout: POLAR.REQUEST_TIMEOUT_SECONDS }

  const [products, discounts] = await Promise.all([
    Array.fromAsync(polar.products.iterList({ ...query, is_archived: false, sorting: [POLAR.PRODUCT.SORTING.NAME] }, options)),
    Array.fromAsync(polar.discounts.iterList({ ...query, sorting: [POLAR.DISCOUNT.SORTING.NAME] }, options)),
  ])

  return polarZodSchemas.priceSnapshot.parse({
    products: products.flatMap((product) => productPrice(product)),
    regionalDiscounts: discounts.flatMap((discount) => regionalDiscount(discount)),
  })
}

export const refreshPriceSnapshot = async (): Promise<Polar["priceSnapshot"]> => {
  const snapshot = await readPolarPrices()
  await storePriceSnapshot(snapshot)

  return snapshot
}

export const readOrFetchPriceSnapshot = async (): Promise<Polar["priceSnapshot"]> => (await readPriceSnapshot()) ?? readPolarPrices()
