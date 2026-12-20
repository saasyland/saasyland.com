import type { JSX } from "react"

import { LICENSE_TIER, type LicenseTier } from "~/src/modules/license/license.constants"
import { TIER_PRICE_SLOT } from "~/src/modules/license/license.pricing"

import { useTierPriceText, useTierPrices } from "~/src/hooks/use-tier-prices"

import { TierPrice } from "~/src/presentation/components/custom/tier-price"

export const Price = ({ tier }: { readonly tier: LicenseTier }): JSX.Element => {
  const priceText = useTierPriceText()
  const regional = useTierPrices()?.tiers[tier]?.regional

  return (
    <>
      <span className="pv-regular">
        <TierPrice tier={tier} />
      </span>
      <span className="pv-regional" {...{ [TIER_PRICE_SLOT.REGIONAL_PRICE]: tier }} suppressHydrationWarning>
        {priceText(regional)}
      </span>
    </>
  )
}

export const PRICE_TAGS = { price: () => <Price tier={LICENSE_TIER.CORE} /> }
