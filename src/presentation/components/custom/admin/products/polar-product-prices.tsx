import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Polar } from "~/src/integrations/polar/polar.types"

import { usePolarProductText } from "~/src/hooks/admin/use-polar-product-text"
import { useFormat } from "~/src/hooks/intl/use-format"

export const PolarProductPrices = ({
  prices,
  recurrence,
}: Readonly<Pick<Polar["catalogueProduct"], "prices" | "recurrence">>): JSX.Element => {
  const t = useTranslations("pages.admin.products.table")
  const format = useFormat()

  const { priceText } = usePolarProductText()

  if (prices.length === 0) {
    return <span className="text-sm text-muted-foreground">{t("prices.none")}</span>
  }

  return (
    <ul className="flex min-w-0 flex-col text-sm font-medium text-foreground tabular-nums">
      {prices.map((price) => (
        <li className="truncate" key={price.id}>
          {priceText({ money: format.currency, price, recurrence })}
        </li>
      ))}
    </ul>
  )
}
