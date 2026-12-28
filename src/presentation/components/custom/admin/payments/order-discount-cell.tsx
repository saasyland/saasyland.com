import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

import { useDiscountLabel } from "~/src/hooks/admin/use-discount-label"

import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

export const OrderDiscountCell = ({ discount }: Readonly<Pick<Order["listRow"], "discount">>): JSX.Element => {
  const t = useTranslations()
  const discountLabel = useDiscountLabel()

  if (discount) {
    return (
      <div className="flex max-w-48 min-w-0 flex-col text-sm">
        <span className="truncate text-foreground">{discountLabel(discount)}</span>
        <span className="text-spec text-muted-foreground">
          <MoneyAmount money={discount.amount} />
        </span>
      </div>
    )
  }

  return <span className="text-sm text-muted-foreground">{t("pages.admin.orders.table.noDiscount")}</span>
}
