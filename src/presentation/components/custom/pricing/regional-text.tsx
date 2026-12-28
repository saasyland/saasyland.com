import type { ComponentProps, JSX } from "react"

import { LICENSE } from "~/src/modules/license/license.constants"

import { useTierPrices } from "~/src/hooks/license/use-tier-prices"

interface RegionalTextProps extends Omit<ComponentProps<"span">, "children"> {
  readonly text: string
}

export const RegionalText = ({ text, ...props }: RegionalTextProps): JSX.Element => {
  const region = useTierPrices()?.region

  return (
    <span {...props} {...{ [LICENSE.TIER_PRICE_SLOT.REGIONAL_TEXT]: text }} suppressHydrationWarning>
      {region ? text : ""}
    </span>
  )
}
