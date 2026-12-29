import type { JSX, ReactNode } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { isCountryCode } from "~/src/modules/_core/utils/country"
import { ORDER } from "~/src/modules/order/order.constants"
import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"

import { useDiscountLabel } from "~/src/hooks/admin/use-discount-label"
import { useFormat } from "~/src/hooks/intl/use-format"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { DetailRow } from "~/src/presentation/components/custom/admin/detail-row"
import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.ORDERS.ORDER)

export const OrderSummary = (): JSX.Element => {
  const t = useTranslations()
  const format = useFormat()
  const discountLabel = useDiscountLabel()
  const { orderId } = route.useParams()

  const { order } = useSuspenseQuery(getOrderQuery({ orderId })).data

  const none = t("pages.admin.orders.detail.none")

  const copied = (term?: ReactNode): ReactNode => {
    if (order.termsCopied) {
      return term ?? none
    }

    return t("pages.admin.orders.detail.mirror.notCopied")
  }

  const values: Record<(typeof ORDER.MIRROR_DETAILS)[number], ReactNode> = {
    billingCountry: copied(isCountryCode(order.billingCountry) ? t(`countries.${order.billingCountry}`) : none),
    changedAt: format.date({ value: order.changedAt }),
    customerId: <span className="font-mono text-spec">{order.customerId}</span>,
    discount: copied(order.discount && discountLabel(order.discount)),
    discountAmount: copied(order.discount && <MoneyAmount money={order.discount.amount} />),
    invoiceNumber: order.invoiceNumber ?? none,
    placedAt: format.date({ value: order.placedAt }),
    product: order.description,
    refunded: <MoneyAmount money={order.refunded} />,
    subscription: order.subscriptionId ?? none,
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
          {ORDER.MIRROR_DETAILS.map((detail) => (
            <DetailRow className="min-w-0 wrap-anywhere" key={detail} term={t(`pages.admin.orders.detail.mirror.fields.${detail}`)}>
              {values[detail]}
            </DetailRow>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}
