import { useMemo } from "react"

import { useTranslations } from "use-intl/react"

import { POLAR_PRICE_TYPE } from "~/src/integrations/polar/polar.constants"
import type { PolarCataloguePrice, PolarCatalogueProduct } from "~/src/integrations/polar/polar.products"

import type { Order } from "~/src/modules/order/order.types"

interface PriceToDescribe extends Readonly<Pick<PolarCatalogueProduct, "recurrence">> {
  readonly money: (money: Order["money"]) => string
  readonly price: PolarCataloguePrice
}

export const usePolarProductText = () => {
  const t = useTranslations("pages.admin.products.table")

  return useMemo(() => {
    const amountText = ({ money, price }: PriceToDescribe): string => {
      if (price.amountType === POLAR_PRICE_TYPE.FIXED) {
        return money(price.money)
      }

      if (price.amountType === POLAR_PRICE_TYPE.CUSTOM) {
        return t("prices.custom", { amount: money(price.money) })
      }

      return t(`prices.${price.amountType}`, { currency: price.currency })
    }

    const priceText = (price: PriceToDescribe): string => {
      const { recurrence } = price
      if (!recurrence) {
        return amountText(price)
      }

      return t(`recurrence.${recurrence.interval}`, { count: recurrence.count, price: amountText(price) })
    }

    const licenseKeyText = ({ activations }: PolarCatalogueProduct["licenseKeys"][number]): string =>
      typeof activations === "number" ? t("machines", { count: activations }) : t("unlimitedMachines")

    return { licenseKeyText, priceText }
  }, [t])
}
