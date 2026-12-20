import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import type { LicenseTier } from "~/src/modules/license/license.constants"
import { TIER_HOURS_FORMAT, TIER_PRICE_SLOT, priceInHours } from "~/src/modules/license/license.pricing"

import { useTierPrices } from "~/src/hooks/use-tier-prices"

export const TierPriceInHours = ({ tier }: { readonly tier: LicenseTier }): JSX.Element => {
  const format = useFormatter()
  const amounts = useTierPrices()?.tiers[tier]

  return (
    <span className="whitespace-nowrap" {...{ [TIER_PRICE_SLOT.HOURS]: tier }} suppressHydrationWarning>
      {amounts && format.number(priceInHours(amounts.regular), TIER_HOURS_FORMAT)}
    </span>
  )
}
