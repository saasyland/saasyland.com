import "@tanstack/react-start/server-only"

import * as zod from "zod"

import { POLAR_BASIS_POINTS_PER_WHOLE } from "~/src/integrations/polar/polar.constants"

import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { type CurrencyCode, fromMinorUnits, toMinorUnits } from "~/src/modules/_core/constants/currency"
import { LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"
import {
  PPP_COOKIE,
  PPP_DECLINED,
  PPP_PERCENT,
  type TierPrices,
  pppMultiplierKey,
  regionalPrice,
} from "~/src/modules/license/license.pricing"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.products"

import { TIER_PRICES } from "~/src/data/license"

import { readCookie } from "~/src/lib/cookie"
import { type PriceSnapshot, readPriceSnapshot, regionalDiscountFor } from "~/src/lib/polar-prices"

interface TierAmount {
  readonly currency: CurrencyCode
  readonly discount?: number
  readonly regional?: number
  readonly regular: number
}

const countryHeaderSchema = zod.string().toUpperCase()

const hasDeclined = (headers: Headers): boolean => readCookie({ header: headers.get("Cookie"), name: PPP_COOKIE }) === PPP_DECLINED

const buyerMultiplierKey = (headers: Headers): number => {
  if (hasDeclined(headers)) {
    return PPP_PERCENT
  }

  return pppMultiplierKey(countryHeaderSchema.safeParse(headers.get(COUNTRY_HEADER)).data)
}

export const buyerTierPrice = (headers: Headers, tier: LicenseTier): number => regionalPrice(TIER_PRICES[tier], buyerMultiplierKey(headers))

export const requestCountry = (headers: Headers): string | undefined => countryHeaderSchema.safeParse(headers.get(COUNTRY_HEADER)).data

export const regionalAmount = (regular: number, basisPoints: number): number =>
  Math.floor((regular * (POLAR_BASIS_POINTS_PER_WHOLE - basisPoints)) / POLAR_BASIS_POINTS_PER_WHOLE)

interface Buyer {
  readonly country: string | undefined
  readonly regional: boolean
}

type SnapshotProduct = PriceSnapshot["products"][number]

const productAmount = (snapshot: PriceSnapshot, product: SnapshotProduct, { country, regional }: Buyer): TierAmount => {
  const regular = fromMinorUnits(product.amount, product.currency)
  const discount = regionalDiscountFor(snapshot, { country, productId: product.id })

  if (!regional || discount === undefined) {
    return { currency: product.currency, regular }
  }

  return {
    currency: product.currency,
    discount: discount.basisPoints / POLAR_BASIS_POINTS_PER_WHOLE,
    regional: regionalAmount(regular, discount.basisPoints),
    regular,
  }
}

const tierAmount = (snapshot: PriceSnapshot, tier: LicenseTier, buyer: Buyer): TierAmount | undefined => {
  const product = snapshot.products.find(({ id }) => id === POLAR_PRODUCT_IDS[tier])

  return product && productAmount(snapshot, product, buyer)
}

export const tierPricesFor = (snapshot: PriceSnapshot, country: string | undefined): TierPrices | undefined => {
  const amounts = LICENSE_TIERS.flatMap((tier) => {
    const amount = tierAmount(snapshot, tier, { country, regional: true })

    return amount === undefined ? [] : [{ ...amount, tier }]
  })
  const [first] = amounts
  const discount = amounts.find((amount) => amount.discount !== undefined)?.discount

  return (
    first && {
      currency: first.currency,
      ...(country !== undefined && discount !== undefined && { region: { country, discount } }),
      tiers: Object.fromEntries(
        amounts.map(({ regional, regular, tier }) => [tier, { ...(regional !== undefined && { regional }), regular }]),
      ),
    }
  )
}

export const buyerTierAmount = async (headers: Headers, tier: LicenseTier): Promise<number> => {
  const snapshot = await readPriceSnapshot()
  const amount = snapshot && tierAmount(snapshot, tier, { country: requestCountry(headers), regional: !hasDeclined(headers) })

  if (amount === undefined) {
    throw new Error(`The Polar price snapshot holds no price for the ${tier} product (POLAR_PRODUCT_IDS.${tier}).`)
  }

  return toMinorUnits(amount.regional ?? amount.regular, amount.currency)
}
