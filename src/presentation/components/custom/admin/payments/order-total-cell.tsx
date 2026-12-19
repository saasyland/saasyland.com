import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

export const OrderTotalCell = ({ refunded, total }: Readonly<Pick<Order["listRow"], "refunded" | "total">>): JSX.Element => {
  const t = useTranslations("pages.admin.orders.table")
  const format = useFormatter()

  return (
    <div className="flex flex-col items-end text-sm font-medium tabular-nums">
      <MoneyAmount money={total} />
      {refunded.amount > 0 && (
        <span className="truncate text-spec font-normal text-muted-foreground">
          {t("refunded", { amount: format.number(refunded.amount, { currency: refunded.currency, style: "currency" }) })}
        </span>
      )}
    </div>
  )
}
