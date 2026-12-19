import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

export const OrderRefundedCell = ({ refunded }: Readonly<Pick<Order["listRow"], "refunded">>): JSX.Element => {
  const t = useTranslations("pages.admin.orders.table")

  if (refunded.amount === 0) {
    return <span className="text-sm text-muted-foreground">{t("noRefund")}</span>
  }

  return (
    <span className="text-sm text-foreground">
      <MoneyAmount money={refunded} />
    </span>
  )
}
