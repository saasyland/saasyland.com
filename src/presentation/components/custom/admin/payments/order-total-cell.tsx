import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

interface OrderTotalCellProps extends ComponentProps<typeof MoneyAmount> {
  readonly refunded: Order["money"]
}

export const OrderTotalCell = ({ refunded, ...props }: OrderTotalCellProps): JSX.Element => {
  const t = useTranslations("pages.admin.orders.table")
  const format = useFormat()

  return (
    <div className="flex flex-col items-end text-sm font-medium tabular-nums">
      <MoneyAmount {...props} />
      {refunded.amount > 0 && (
        <span className="max-w-full truncate text-spec font-normal text-muted-foreground">
          {t("refunded", { amount: format.currency(refunded) })}
        </span>
      )}
    </div>
  )
}
