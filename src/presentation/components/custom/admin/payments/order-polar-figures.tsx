import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { isCountryCode } from "~/src/modules/_core/utils/country"
import { ORDER_POLAR_AMOUNTS, ORDER_POLAR_DETAILS } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"

import { DetailRow } from "~/src/presentation/components/custom/admin/detail-row"
import { OrderInvoice } from "~/src/presentation/components/custom/admin/payments/order-invoice"
import { OrderStatusBadge } from "~/src/presentation/components/custom/admin/payments/order-status-badge"
import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

type PolarDetail = (typeof ORDER_POLAR_DETAILS)[number]

export const OrderPolarFigures = ({ live }: { readonly live: Order["polarOrder"] }): JSX.Element => {
  const t = useTranslations()

  const none = t("pages.admin.orders.detail.none")

  const given = (text: string): string => (text.length > 0 ? text : none)

  const discount = (): string => {
    const code = live.discountCode ?? ""
    const name = live.discountName ?? ""

    if (name.length > 0 && code.length > 0) {
      return t("pages.admin.orders.discount.withCode", { code, name })
    }

    return given(name)
  }

  const values: Record<PolarDetail, JSX.Element | string> = {
    billingCountry: isCountryCode(live.billingCountry) ? t(`countries.${live.billingCountry}`) : none,
    billingName: given(live.billingName ?? ""),
    customerEmail: given(live.customerEmail ?? ""),
    customerName: given(live.customerName ?? ""),
    discountName: discount(),
    status: <OrderStatusBadge status={live.orderStatus} />,
  }

  return (
    <div className="flex flex-col gap-4">
      <dl className="divide-y divide-border text-sm">
        {ORDER_POLAR_AMOUNTS.map((amount) => (
          <DetailRow className="font-medium" key={amount} term={t(`pages.admin.orders.detail.polar.amounts.${amount}`)}>
            <MoneyAmount money={live.amounts[amount]} />
          </DetailRow>
        ))}
      </dl>
      <dl className="divide-y divide-border border-t border-border text-sm">
        {ORDER_POLAR_DETAILS.map((detail) => (
          <DetailRow className="min-w-0 wrap-anywhere" key={detail} term={t(`pages.admin.orders.detail.polar.fields.${detail}`)}>
            {values[detail]}
          </DetailRow>
        ))}
      </dl>
      <OrderInvoice invoiceUrl={live.invoiceUrl} />
    </div>
  )
}
