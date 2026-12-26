import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import { REGIONAL_DISCOUNT_FORMAT, TIER_PRICE_SLOT } from "~/src/modules/license/license.constants"

import { useTierPrices } from "~/src/hooks/use-tier-prices"

export const RegionalDiscount = (): JSX.Element => {
  const format = useFormatter()
  const region = useTierPrices()?.region

  return (
    <span {...{ [TIER_PRICE_SLOT.REGIONAL_DISCOUNT]: "" }} suppressHydrationWarning>
      {region ? format.number(region.discount, REGIONAL_DISCOUNT_FORMAT) : ""}
    </span>
  )
}
