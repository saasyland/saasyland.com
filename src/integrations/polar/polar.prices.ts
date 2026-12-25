import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { polar } from "~/src/integrations/polar/polar.config"
import {
  POLAR_DISCOUNT_SORTING,
  POLAR_PAGE_SIZE,
  POLAR_PRICE_TYPE,
  POLAR_PRODUCT_SORTING,
  POLAR_REQUEST_TIMEOUT_SECONDS,
} from "~/src/integrations/polar/polar.constants"
import {
  type PriceSnapshot,
  type PriceSnapshotInput,
  priceSnapshotSchema,
  readPriceSnapshot,
  storePriceSnapshot,
} from "~/src/integrations/polar/polar.price-snapshot"
import { regionalCountries } from "~/src/integrations/polar/polar.utils"

import { countryCodeField } from "~/src/modules/_core/utils/zod-fields"

const productPrice = ({ id, prices }: models.Product): PriceSnapshotInput["products"] =>
  prices
    .flatMap((price) => {
      if (price.is_archived || price.amount_type !== POLAR_PRICE_TYPE.FIXED) {
        return []
      }

      return [{ amount: price.price_amount, currency: price.price_currency, id }]
    })
    .slice(0, 1)

const regionalDiscount = (discount: models.Discount): PriceSnapshotInput["regionalDiscounts"] => {
  const countries = regionalCountries(discount)

  if (countries && "basis_points" in discount) {
    return [
      {
        basisPoints: discount.basis_points,
        countries: countries.flatMap((country) => countryCodeField.safeParse(country).data ?? []),
        productIds: discount.products.map(({ id }) => id),
      },
    ]
  }

  return []
}

const readPolarPrices = async (): Promise<PriceSnapshot> => {
  const query = { limit: POLAR_PAGE_SIZE, organization_id: env.POLAR_ORGANIZATION_ID }
  const options = { timeout: POLAR_REQUEST_TIMEOUT_SECONDS }

  const [products, discounts] = await Promise.all([
    Array.fromAsync(polar.products.iterList({ ...query, is_archived: false, sorting: [POLAR_PRODUCT_SORTING.NAME] }, options)),
    Array.fromAsync(polar.discounts.iterList({ ...query, sorting: [POLAR_DISCOUNT_SORTING.NAME] }, options)),
  ])

  return priceSnapshotSchema.parse({
    products: products.flatMap((product) => productPrice(product)),
    regionalDiscounts: discounts.flatMap((discount) => regionalDiscount(discount)),
  })
}

export const refreshPriceSnapshot = async (): Promise<PriceSnapshot> => {
  const snapshot = await readPolarPrices()
  await storePriceSnapshot(snapshot)

  return snapshot
}

export const readOrFetchPriceSnapshot = async (): Promise<PriceSnapshot> => (await readPriceSnapshot()) ?? readPolarPrices()
