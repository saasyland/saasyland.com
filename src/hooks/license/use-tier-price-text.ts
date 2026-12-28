import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useTierPrices } from "~/src/hooks/license/use-tier-prices"

export const useTierPriceText = (): ((amount?: number) => string) => {
  const format = useFormat()
  const prices = useTierPrices()

  return (amount) =>
    prices && typeof amount === "number" ? format.currency({ amount, currency: prices.currency, format: I18N.FORMATS.number.price }) : ""
}
