import { useMemo } from "react"

import { useFormatter } from "use-intl/react"

import { TIER_PRICE_SLOT, type TierPrices, parseTierPrices, tierPriceFormat } from "~/src/modules/license/license.pricing"

import { readBodyStamp } from "~/src/lib/body-stamp"

export const useTierPrices = (): TierPrices | undefined => {
  const stamp = readBodyStamp(TIER_PRICE_SLOT.STAMP)

  return useMemo(() => parseTierPrices(stamp), [stamp])
}

export const useTierPriceText = (): ((amount: number | undefined) => string) => {
  const format = useFormatter()
  const prices = useTierPrices()

  return (amount) => (amount === undefined || prices === undefined ? "" : format.number(amount, tierPriceFormat(prices.currency)))
}
