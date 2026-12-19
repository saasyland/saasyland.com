import type { JSX, ReactNode } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { ORDER_MIRROR_DETAILS } from "~/src/modules/order/order.constants"
import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"

import { useDiscountLabel } from "~/src/hooks/use-discount-label"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { DetailRow } from "~/src/presentation/components/custom/admin/detail-row"
import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

type MirrorDetail = (typeof ORDER_MIRROR_DETAILS)[number]

const route = getRouteApi("/admin/orders/$orderId")

export const OrderSummary = (): JSX.Element => {
  const t = useTranslations()
  const discountLabel = useDiscountLabel()
  const { orderId } = route.useParams()

  const { order } = useSuspenseQuery(getOrderQuery({ orderId })).data

  const optional = (value: string | null): string => {
    if (value === null) {
      return t("pages.admin.orders.detail.none")
    }

    return value
  }

  const notCopied = t("pages.admin.orders.detail.mirror.notCopied")

  const discount = (): ReactNode => {
    if (!order.termsCopied) {
      return notCopied
    }

    if (order.discount === undefined) {
      return t("pages.admin.orders.detail.none")
    }

    return discountLabel(order.discount)
  }

  const discountAmount = (): ReactNode => {
    if (!order.termsCopied) {
      return notCopied
    }

    if (order.discount === undefined) {
      return t("pages.admin.orders.detail.none")
    }

    return <MoneyAmount money={order.discount.amount} />
  }

  const country = (): ReactNode => {
    if (!order.termsCopied) {
      return notCopied
    }

    if (order.billingCountry === undefined) {
      return t("pages.admin.orders.detail.none")
    }

    return t(`countries.${order.billingCountry}`)
  }

  const values: Record<MirrorDetail, ReactNode> = {
    billingCountry: country(),
    changedAt: t("dates.dateTime", { value: order.changedAt }),
    customerId: <span className="font-mono text-spec">{order.customerId}</span>,
    discount: discount(),
    discountAmount: discountAmount(),
    invoiceNumber: optional(order.invoiceNumber),
    placedAt: t("dates.dateTime", { value: order.placedAt }),
    product: order.description,
    refunded: <MoneyAmount money={order.refunded} />,
    subscription: optional(order.subscriptionId),
    total: <MoneyAmount money={order.total} />,
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("pages.admin.orders.detail.mirror.title")}</h2>
        </CardTitle>
        <CardDescription>{t("pages.admin.orders.detail.mirror.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="divide-y divide-border text-sm">
          {ORDER_MIRROR_DETAILS.map((detail) => (
            <DetailRow className="min-w-0 wrap-anywhere" key={detail} term={t(`pages.admin.orders.detail.mirror.fields.${detail}`)}>
              {values[detail]}
            </DetailRow>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}
