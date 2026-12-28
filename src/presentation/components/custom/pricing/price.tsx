import type { JSX } from "react"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { useTierPriceText } from "~/src/hooks/license/use-tier-price-text"
import { useTierPrices } from "~/src/hooks/license/use-tier-prices"

import { TierPrice } from "~/src/presentation/components/custom/pricing/tier-price"

export const Price = ({ tier }: { readonly tier: License["select"]["tier"] }): JSX.Element => {
  const priceText = useTierPriceText()
  const regional = useTierPrices()?.tiers[tier]?.regional

  return (
    <>
      <span className="pv-regular">
        <TierPrice tier={tier} />
      </span>
      <span className="pv-regional" {...{ [LICENSE.TIER_PRICE_SLOT.REGIONAL_PRICE]: tier }} suppressHydrationWarning>
        {priceText(regional)}
      </span>
    </>
  )
}
