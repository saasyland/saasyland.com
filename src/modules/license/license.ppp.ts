import "@tanstack/react-start/server-only"

import { POLAR_BASIS_POINTS_PER_WHOLE } from "~/src/integrations/polar/polar.constants"
import { type PriceSnapshot, regionalDiscountFor } from "~/src/integrations/polar/polar.price-snapshot"

import type { CurrencyCode } from "~/src/modules/_core/constants/currency"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"
import type { TierPrices } from "~/src/modules/license/license.pricing"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"

interface RegionalOffer {
  readonly country: string
  readonly discount: number
  readonly price: number
}

interface TierAmount {
  readonly currency: CurrencyCode
  readonly offer?: RegionalOffer
  readonly regular: number
}

export const regionalAmount = ({ basisPoints, regular }: { readonly basisPoints: number; readonly regular: number }): number =>
  Math.floor((regular * (POLAR_BASIS_POINTS_PER_WHOLE - basisPoints)) / POLAR_BASIS_POINTS_PER_WHOLE)

interface Buyer {
  readonly country: string | undefined
  readonly regional: boolean
}

const productAmount = ({
  buyer: { country = "", regional },
  product,
  snapshot,
}: {
  readonly buyer: Buyer
  readonly product: PriceSnapshot["products"][number]
  readonly snapshot: PriceSnapshot
}): TierAmount => {
  const regular = fromMinorUnits({ currency: product.currency, minorUnits: product.amount })
  const discount = regionalDiscountFor({ country, productId: product.id, snapshot })

  if (regional && discount) {
    return {
      currency: product.currency,
      offer: {
        country,
        discount: discount.basisPoints / POLAR_BASIS_POINTS_PER_WHOLE,
        price: regionalAmount({ basisPoints: discount.basisPoints, regular }),
      },
      regular,
    }
  }

  return { currency: product.currency, regular }
}

export const tierAmount = ({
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

    return amount ? [{ ...amount, tier }] : []
  })
  const [first] = amounts
  const [offer] = amounts.flatMap((amount) => (amount.offer ? [amount.offer] : []))

  return (
    first && {
      currency: first.currency,
      ...(offer && { region: { country: offer.country, discount: offer.discount } }),
      tiers: Object.fromEntries(
        amounts.map((amount) => [amount.tier, { ...(amount.offer && { regional: amount.offer.price }), regular: amount.regular }]),
      ),
    }
  )
}
