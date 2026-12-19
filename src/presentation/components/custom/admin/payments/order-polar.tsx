import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { POLAR_READ } from "~/src/modules/order/order.constants"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { OrderPolarFigures } from "~/src/presentation/components/custom/admin/payments/order-polar-figures"
import { UnavailableNotice } from "~/src/presentation/components/custom/unavailable-notice"

const route = getRouteApi("/admin/orders/$orderId")

export const OrderPolar = (): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.polar")
  const { orderId } = route.useParams()

  const { polar } = useSuspenseQuery(orderPolarQuery({ orderId })).data

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {polar.read === POLAR_READ.UNAVAILABLE && (
          <UnavailableNotice description={t("unavailable.description")} title={t("unavailable.title")} />
        )}
        {polar.read === POLAR_READ.AVAILABLE && <OrderPolarFigures live={polar} />}
      </CardContent>
    </Card>
  )
}
