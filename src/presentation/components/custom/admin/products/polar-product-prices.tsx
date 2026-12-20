import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { PolarCatalogueProduct } from "~/src/integrations/polar/polar.products"

import type { Order } from "~/src/modules/order/order.types"

import { usePolarProductText } from "~/src/hooks/use-polar-product-text"

export const PolarProductPrices = ({ prices, recurrence }: Readonly<Pick<PolarCatalogueProduct, "prices" | "recurrence">>): JSX.Element => {
  const t = useTranslations("pages.admin.products.table")
  const format = useFormatter()

  const { priceText } = usePolarProductText()

  const money = ({ amount, currency }: Order["money"]): string => format.number(amount, { currency, style: "currency" })

  if (prices.length === 0) {
    return <span className="text-sm text-muted-foreground">{t("prices.none")}</span>
  }

  return (
    <ul className="flex min-w-0 flex-col text-sm font-medium text-foreground tabular-nums">
      {prices.map((price) => (
        <li className="truncate" key={price.id}>
          {priceText({ money, price, recurrence })}
        </li>
      ))}
    </ul>
  )
}
