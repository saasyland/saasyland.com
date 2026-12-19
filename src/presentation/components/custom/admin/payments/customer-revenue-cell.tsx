import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

export const CustomerRevenueCell = ({ revenue }: Readonly<Pick<Order["customerRow"], "revenue">>): JSX.Element => {
  const t = useTranslations("pages.admin.customers.table")

  if (revenue.length === 0) {
    return <span className="text-sm text-muted-foreground">{t("noRevenue")}</span>
  }

  return (
    <ul className="flex flex-col items-end text-sm font-medium text-foreground tabular-nums">
      {revenue.map((money) => (
        <li key={money.currency}>
          <MoneyAmount money={money} />
        </li>
      ))}
    </ul>
  )
}
