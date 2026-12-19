import "@tanstack/react-start/server-only"

import { POLAR_BASIS_POINTS_PER_WHOLE } from "~/src/integrations/polar/polar.constants"
import { type PriceSnapshot, readOrFetchPriceSnapshot, regionalDiscountFor } from "~/src/integrations/polar/polar.price-snapshot"

import { type CurrencyCode } from "~/src/modules/_core/constants/currency"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { fromMinorUnits, toMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"
import {
  PPP_COOKIE,
  PPP_DECLINED,
  PPP_PERCENT,
  type TierPrices,
  pppMultiplierKey,
  regionalPrice,
} from "~/src/modules/license/license.pricing"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"

import { TIER_PRICES } from "~/src/data/license"

import { readCookie } from "~/src/lib/cookie"

interface TierAmount {
  readonly currency: CurrencyCode
  readonly discount?: number
  readonly regional?: number
  readonly regular: number
}

const hasDeclined = (headers: Headers): boolean => readCookie({ header: headers.get("Cookie"), name: PPP_COOKIE }) === PPP_DECLINED

const buyerMultiplierKey = (headers: Headers): number => {
  if (hasDeclined(headers)) {
    return PPP_PERCENT
  }

  return pppMultiplierKey(requestCountry(headers))
}

export const buyerTierPrice = ({ headers, tier }: { readonly headers: Headers; readonly tier: LicenseTier }): number =>
  regionalPrice({ amount: TIER_PRICES[tier], multiplierKey: buyerMultiplierKey(headers) })

export const regionalAmount = ({ basisPoints, regular }: { readonly basisPoints: number; readonly regular: number }): number =>
  Math.floor((regular * (POLAR_BASIS_POINTS_PER_WHOLE - basisPoints)) / POLAR_BASIS_POINTS_PER_WHOLE)

interface Buyer {
  readonly country: string | undefined
  readonly regional: boolean
}

type SnapshotProduct = PriceSnapshot["products"][number]

const productAmount = ({
  buyer: { country, regional },
  product,
  snapshot,
}: {
  readonly buyer: Buyer
  readonly product: SnapshotProduct
  readonly snapshot: PriceSnapshot
}): TierAmount => {
  const regular = fromMinorUnits({ currency: product.currency, minorUnits: product.amount })
  const discount = regionalDiscountFor({ country, productId: product.id, snapshot })

  if (!regional || discount === undefined) {
    return { currency: product.currency, regular }
  }

  return {
    currency: product.currency,
    discount: discount.basisPoints / POLAR_BASIS_POINTS_PER_WHOLE,
    regional: regionalAmount({ basisPoints: discount.basisPoints, regular }),
    regular,
  }
}

const tierAmount = ({
  buyer,
  snapshot,
  tier,
}: {
  readonly buyer: Buyer
  readonly snapshot: PriceSnapshot
  readonly tier: LicenseTier
}): TierAmount | undefined => {
  const product = snapshot.products.find(({ id }) => id === POLAR_PRODUCT_IDS[tier])

  return product && productAmount({ buyer, product, snapshot })
}

export const tierPricesFor = ({
  country,
  snapshot,
}: {
  readonly country: string | undefined
  readonly snapshot: PriceSnapshot
}): TierPrices | undefined => {
  const amounts = LICENSE_TIERS.flatMap((tier) => {
    const amount = tierAmount({ buyer: { country, regional: true }, snapshot, tier })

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

export const buyerTierAmount = async ({ headers, tier }: { readonly headers: Headers; readonly tier: LicenseTier }): Promise<number> => {
  const snapshot = await readOrFetchPriceSnapshot()
  const amount = tierAmount({ buyer: { country: requestCountry(headers), regional: !hasDeclined(headers) }, snapshot, tier })

  if (amount === undefined) {
    throw new Error(`The Polar price snapshot holds no price for the ${tier} product (POLAR_PRODUCT_IDS.${tier}).`)
  }

  return toMinorUnits({ amount: amount.regional ?? amount.regular, currency: amount.currency })
}
