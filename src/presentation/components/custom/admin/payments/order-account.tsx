import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { OrderAccountUser } from "~/src/presentation/components/custom/admin/payments/order-account-user"

export const OrderAccount = (): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.account")

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm">
        <OrderAccountUser />
      </CardContent>
    </Card>
  )
}
