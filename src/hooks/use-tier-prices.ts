import { useFormatter } from "use-intl/react"

import { TIER_PRICE_SLOT } from "~/src/modules/license/license.constants"
import { type TierPrices, parseTierPrices, tierPriceFormat } from "~/src/modules/license/license.pricing"

import { useBodyStamp } from "~/src/hooks/use-body-stamp"

export const useTierPrices = (): TierPrices | undefined => parseTierPrices(useBodyStamp(TIER_PRICE_SLOT.STAMP))

export const useTierPriceText = (): ((amount?: number) => string) => {
  const format = useFormatter()
  const prices = useTierPrices()

  return (amount) => (prices && typeof amount === "number" ? format.number(amount, tierPriceFormat(prices.currency)) : "")
}
