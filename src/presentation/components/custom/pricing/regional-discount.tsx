import type { JSX } from "react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useTierPrices } from "~/src/hooks/license/use-tier-prices"

export const RegionalDiscount = (): JSX.Element => {
  const format = useFormat()
  const region = useTierPrices()?.region

  return (
    <span {...{ [LICENSE.TIER_PRICE_SLOT.REGIONAL_DISCOUNT]: "" }} suppressHydrationWarning>
      {region ? format.number(region.discount, I18N.FORMATS.number.percent) : ""}
    </span>
  )
}
