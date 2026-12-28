import type { JSX } from "react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"
import { priceInHours } from "~/src/modules/license/license.pricing"
import type { License } from "~/src/modules/license/license.types"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useTierPrices } from "~/src/hooks/license/use-tier-prices"

export const TierPriceInHours = ({ tier }: { readonly tier: License["select"]["tier"] }): JSX.Element => {
  const format = useFormat()
  const amounts = useTierPrices()?.tiers[tier]

  return (
    <span className="whitespace-nowrap" {...{ [LICENSE.TIER_PRICE_SLOT.HOURS]: tier }} suppressHydrationWarning>
      {amounts && format.number(priceInHours(amounts.regular), I18N.FORMATS.number.hours)}
    </span>
  )
}
