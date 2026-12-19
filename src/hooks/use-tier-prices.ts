import { useFormatter } from "use-intl/react"

import { TIER_PRICE_SLOT, type TierPrices, parseTierPrices, tierPriceFormat } from "~/src/modules/license/license.pricing"

import { useBodyStamp } from "~/src/hooks/use-body-stamp"

export const useTierPrices = (): TierPrices | undefined => parseTierPrices(useBodyStamp(TIER_PRICE_SLOT.STAMP))

export const useTierPriceText = (): ((amount: number | undefined) => string) => {
  const format = useFormatter()
  const prices = useTierPrices()

  return (amount) => (amount === undefined || prices === undefined ? "" : format.number(amount, tierPriceFormat(prices.currency)))
}
