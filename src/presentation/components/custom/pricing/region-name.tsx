import type { JSX } from "react"

import { useLocale } from "use-intl/react"

import { TIER_PRICE_SLOT } from "~/src/modules/license/license.constants"
import { regionName } from "~/src/modules/license/license.pricing"

import { useTierPrices } from "~/src/hooks/use-tier-prices"

export const RegionName = (): JSX.Element => {
  const locale = useLocale()
  const region = useTierPrices()?.region

  return (
    <span {...{ [TIER_PRICE_SLOT.REGION]: "" }} suppressHydrationWarning>
      {region ? regionName({ country: region.country, locale }) : ""}
    </span>
  )
}
