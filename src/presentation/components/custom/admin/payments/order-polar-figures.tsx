import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { ORDER_POLAR_AMOUNTS, ORDER_POLAR_DETAILS } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"

import { AnchorButton } from "~/src/presentation/components/shadcn/button"

import { DetailRow } from "~/src/presentation/components/custom/admin/detail-row"
import { OrderStatusBadge } from "~/src/presentation/components/custom/admin/payments/order-status-badge"
import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

type PolarDetail = (typeof ORDER_POLAR_DETAILS)[number]

export const OrderPolarFigures = ({ live }: { readonly live: Order["polarOrder"] }): JSX.Element => {
  const t = useTranslations()

  const given = (value: string | null | undefined): string => {
    if (value === null || value === undefined || value.length === 0) {
      return t("pages.admin.orders.detail.none")
    }

    return value
  }

  const country = (code: Order["polarOrder"]["billingCountry"]): string => {
    if (code === undefined) {
      return t("pages.admin.orders.detail.none")
    }

    return t(`countries.${code}`)
  }

  const discount = (): string => {
    if (live.discountName === undefined) {
      return t("pages.admin.orders.detail.none")
    }

    if (live.discountCode === undefined || live.discountCode === null) {
      return live.discountName
    }

    return t("pages.admin.orders.discount.withCode", { code: live.discountCode, name: live.discountName })
  }

  const values: Record<PolarDetail, JSX.Element | string> = {
    billingCountry: country(live.billingCountry),
    billingName: given(live.billingName),
    customerEmail: given(live.customerEmail),
    customerName: given(live.customerName),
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
      {live.invoiceUrl !== undefined && (
        <AnchorButton className="w-fit" href={live.invoiceUrl} rel="noreferrer" size="sm" target="_blank" variant="outline">
          {t("pages.admin.orders.detail.polar.invoice")}
        </AnchorButton>
      )}
      {live.invoiceUrl === undefined && <p className="text-sm text-muted-foreground">{t("pages.admin.orders.detail.polar.noInvoice")}</p>}
    </div>
  )
}
