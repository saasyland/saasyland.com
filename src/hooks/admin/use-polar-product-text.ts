import { useMemo } from "react"

import { useTranslations } from "use-intl/react"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import type { Polar } from "~/src/integrations/polar/polar.types"

import type { Order } from "~/src/modules/order/order.types"

interface PriceToDescribe extends Readonly<Pick<Polar["catalogueProduct"], "recurrence">> {
  readonly money: (money: Order["money"]) => string
  readonly price: Polar["catalogueProduct"]["prices"][number]
}

export const usePolarProductText = () => {
  const t = useTranslations("pages.admin.products.table")

  return useMemo(() => {
    const amountText = ({ money, price }: PriceToDescribe): string => {
      if (price.amountType === POLAR.PRICE.TYPE.FIXED) {
        return money(price.money)
      }

      if (price.amountType === POLAR.PRICE.TYPE.CUSTOM) {
        return t("prices.custom", { amount: money(price.money) })
      }

      return t(`prices.${price.amountType}`, { currency: price.currency })
    }

    const priceText = (price: PriceToDescribe): string => {
      const { recurrence } = price
      if (recurrence) {
        return t(`recurrence.${recurrence.interval}`, { count: recurrence.count, price: amountText(price) })
      }

      return amountText(price)
    }

    const licenseKeyText = ({ activations }: Polar["catalogueProduct"]["licenseKeys"][number]): string =>
      typeof activations === "number" ? t("machines", { count: activations }) : t("unlimitedMachines")

    return { licenseKeyText, priceText }
  }, [t])
}
