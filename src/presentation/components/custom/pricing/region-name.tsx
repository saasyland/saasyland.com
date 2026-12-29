import type { JSX } from "react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { LICENSE } from "~/src/modules/license/license.constants"
import { regionName } from "~/src/modules/license/license.pricing"

import { useTierPrices } from "~/src/hooks/license/use-tier-prices"

export const RegionName = (): JSX.Element => {
  const locale = getCurrentLocale()
  const region = useTierPrices()?.region

  return (
    <span {...{ [LICENSE.TIER_PRICE_SLOT.REGION]: "" }} suppressHydrationWarning>
      {region ? regionName({ country: region.country, locale }) : ""}
    </span>
  )
}
