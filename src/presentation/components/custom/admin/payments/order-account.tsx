import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link, getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"

import { TEXT_LINK_CLASS } from "~/src/presentation/theme/typography"

import { cn } from "~/src/lib/cn"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

const route = getRouteApi("/admin/orders/$orderId")

export const OrderAccount = (): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.account")
  const { orderId } = route.useParams()

  const { user } = useSuspenseQuery(getOrderQuery({ orderId })).data.order

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm">
        {user === null && <p className="text-muted-foreground">{t("none")}</p>}
        {user !== null && (
          <div className="flex flex-col gap-1">
            <Link className={cn("w-fit", TEXT_LINK_CLASS)} params={{ userId: user.id }} to="/admin/users/$userId">
              {user.name}
            </Link>
            <span className="text-muted-foreground">{user.email}</span>
            <p className="mt-2 text-muted-foreground">{t("profile")}</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
