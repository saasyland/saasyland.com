import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { OrderDisputesList } from "~/src/presentation/components/custom/admin/payments/order-disputes-list"
import { UnavailableNotice } from "~/src/presentation/components/custom/feedback/unavailable-notice"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.ORDERS.ORDER)

export const OrderDisputes = (): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.disputes")
  const { orderId } = route.useParams()

  const { disputes } = useSuspenseQuery(orderPolarQuery({ orderId })).data

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {disputes.outcome === READ_OUTCOME.UNAVAILABLE && (
          <UnavailableNotice description={t("unavailable.description")} title={t("unavailable.title")} />
        )}
        {disputes.outcome === READ_OUTCOME.READY && <OrderDisputesList disputes={disputes.disputes} />}
      </CardContent>
    </Card>
  )
}
