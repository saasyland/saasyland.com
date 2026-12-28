import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ORDER } from "~/src/modules/order/order.constants"
import { recentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"
import { RecentOrdersEmpty } from "~/src/presentation/components/custom/billing/recent-orders-empty"

import { ORDER_STATUS_BADGES } from "~/src/presentation/styles/classes/orders"

import { ROUTES } from "~/src/routes"

export const RecentOrdersCard = (): JSX.Element => {
  const t = useTranslations("components.custom.recent-orders")
  const tStatus = useTranslations("pages.billing.orders.status")
  const format = useFormat()

  const orders = useSuspenseQuery(recentOrdersQuery).data.orders.slice(0, ORDER.RECENT_LIMIT)

  return (
    <Card className="lg:col-span-1">
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardAction>
          <Link
            className="rounded-sm text-body-sm text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            to={ROUTES.APP.BILLING}
          >
            {t("all")}
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {orders.length === 0 && <RecentOrdersEmpty />}
        <ul className="flex flex-col divide-y divide-border empty:hidden">
          {orders.map((order) => (
            <li className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0" key={order.id}>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-body-sm font-medium wrap-anywhere text-foreground">{order.description}</span>
                <span className="text-spec text-muted-foreground">
                  {format.date({ format: I18N.FORMATS.dateTime.date, value: order.placedAt })}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-body-sm font-medium text-foreground">
                  <MoneyAmount money={order.total} />
                </span>
                <Badge variant={ORDER_STATUS_BADGES[order.status]}>{tStatus(order.status)}</Badge>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
