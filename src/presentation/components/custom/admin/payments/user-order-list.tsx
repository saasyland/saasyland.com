import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link, getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { userOrdersQuery } from "~/src/modules/order/use-cases/get-user-orders"

import { useFormat } from "~/src/hooks/intl/use-format"

import { OrderStatusBadge } from "~/src/presentation/components/custom/admin/payments/order-status-badge"
import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.USERS.USER)

export const UserOrderList = (): JSX.Element => {
  const t = useTranslations()
  const format = useFormat()

  const { userId } = route.useParams()
  const { orders } = useSuspenseQuery(userOrdersQuery({ userId })).data

  if (orders.length === 0) {
    return <p className="text-muted-foreground">{t("pages.admin.customers.profile.none")}</p>
  }

  return (
    <ul className="divide-y divide-border border-t border-border">
      {orders.map((order) => (
        <li className="flex items-center justify-between gap-4 py-2.5" key={order.id}>
          <Link
            className="flex min-w-0 flex-col rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            params={{ orderId: order.id }}
            to={ROUTES.ADMIN.ORDERS.ORDER}
          >
            <span className="truncate font-medium text-foreground">{order.description}</span>
            <span className="text-spec text-muted-foreground">{format.date({ value: order.placedAt })}</span>
          </Link>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <MoneyAmount money={order.total} />
            <OrderStatusBadge status={order.status} />
          </div>
        </li>
      ))}
    </ul>
  )
}
