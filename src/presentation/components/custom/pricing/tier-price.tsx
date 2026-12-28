import type { JSX } from "react"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { useTierPriceText } from "~/src/hooks/license/use-tier-price-text"
import { useTierPrices } from "~/src/hooks/license/use-tier-prices"

export const TierPrice = ({ tier }: { readonly tier: License["select"]["tier"] }): JSX.Element => {
  const priceText = useTierPriceText()
  const prices = useTierPrices()

  return (
    <span {...{ [LICENSE.TIER_PRICE_SLOT.PRICE]: tier }} suppressHydrationWarning>
      {priceText(prices?.tiers[tier]?.regular)}
    </span>
  )
}
