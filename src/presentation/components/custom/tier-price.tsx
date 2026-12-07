import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import type { LicenseTier } from "~/src/modules/license/license.constants"
import { TIER_HOURS_FORMAT, TIER_PRICE_SLOT, priceInHours } from "~/src/modules/license/license.pricing"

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

export const TierPriceInHours = ({ tier }: { readonly tier: LicenseTier }): JSX.Element => {
  const format = useFormatter()
  const regular = useTierPrices()?.tiers[tier]?.regular

  return (
    <span className="whitespace-nowrap" {...{ [TIER_PRICE_SLOT.HOURS]: tier }} suppressHydrationWarning>
      {regular === undefined ? "" : format.number(priceInHours(regular), TIER_HOURS_FORMAT)}
    </span>
  )
}
