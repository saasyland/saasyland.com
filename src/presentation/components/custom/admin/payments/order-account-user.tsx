import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link, getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"

import { TEXT_LINK_CLASS } from "~/src/presentation/theme/typography"

import { cn } from "~/src/lib/cn"

const route = getRouteApi("/admin/orders/$orderId")

export const OrderAccountUser = (): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.account")
  const { orderId } = route.useParams()

  const { user } = useSuspenseQuery(getOrderQuery({ orderId })).data.order

  if (!user) {
    return <p className="text-muted-foreground">{t("none")}</p>
  }

  return (
    <div className="flex flex-col gap-1">
      <Link className={cn("w-fit", TEXT_LINK_CLASS)} params={{ userId: user.id }} to="/admin/users/$userId">
        {user.name}
      </Link>
      <span className="text-muted-foreground">{user.email}</span>
      <p className="mt-2 text-muted-foreground">{t("profile")}</p>
    </div>
  )
}
