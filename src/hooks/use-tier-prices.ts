import { useMemo } from "react"

import { useFormatter } from "use-intl/react"

import { TIER_PRICE_SLOT, type TierPrices, parseTierPrices, tierPriceFormat } from "~/src/modules/license/license.pricing"

const NO_STAMP = ""

const readStamp = (): string =>
  typeof document === "undefined" ? NO_STAMP : (document.body.getAttribute(TIER_PRICE_SLOT.STAMP) ?? NO_STAMP)

export const useTierPrices = (): TierPrices | undefined => {
  const stamp = readStamp()

  return useMemo(() => parseTierPrices(stamp), [stamp])
}

export const useTierPriceText = (): ((amount: number | undefined) => string) => {
  const format = useFormatter()
  const prices = useTierPrices()

  return (amount) => (amount === undefined || prices === undefined ? "" : format.number(amount, tierPriceFormat(prices.currency)))
}
