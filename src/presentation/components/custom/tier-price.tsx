import type { JSX } from "react"

import type { LicenseTier } from "~/src/modules/license/license.constants"
import { TIER_PRICE_SLOT } from "~/src/modules/license/license.pricing"

import { useTierPriceText, useTierPrices } from "~/src/hooks/use-tier-prices"

export const TierPrice = ({ tier }: { readonly tier: LicenseTier }): JSX.Element => {
  const priceText = useTierPriceText()
  const prices = useTierPrices()

  return (
    <span {...{ [TIER_PRICE_SLOT.PRICE]: tier }} suppressHydrationWarning>
      {priceText(prices?.tiers[tier]?.regular)}
    </span>
  )
}
