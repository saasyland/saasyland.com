import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { userOrdersQuery } from "~/src/modules/order/use-cases/get-user-orders"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { UserOrderList } from "~/src/presentation/components/custom/admin/payments/user-order-list"
import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.USERS.USER)

export const UserOrders = (): JSX.Element => {
  const t = useTranslations()

  const { userId } = route.useParams()
  const { revenue } = useSuspenseQuery(userOrdersQuery({ userId })).data

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("pages.admin.customers.profile.title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <dl className="flex items-start justify-between gap-4">
          <dt className="text-muted-foreground">{t("pages.admin.customers.profile.revenue")}</dt>
          <dd className="flex flex-col items-end font-medium text-foreground">
            {revenue.length === 0 && (
              <span className="font-normal text-muted-foreground">{t("pages.admin.customers.table.noRevenue")}</span>
            )}
            {revenue.map((money) => (
              <MoneyAmount key={money.currency} money={money} />
            ))}
          </dd>
        </dl>
        <UserOrderList />
      </CardContent>
    </Card>
  )
}
