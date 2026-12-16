import { type JSX, Suspense } from "react"

import { type QueryClient, noop, useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Receipt } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { RECENT_ORDERS_LIMIT } from "~/src/modules/order/order.constants"
import { recentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { Badge } from "~/src/presentation/components/shadcn/badge"
import { LinkButton } from "~/src/presentation/components/shadcn/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

import { ORDER_STATUS_BADGES } from "~/src/presentation/components/custom/billing/billing-orders"
import { RecentOrdersPending } from "~/src/presentation/components/custom/billing/billing-pending"
import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

import { ROUTES } from "~/src/routes"

export const loadRecentOrders = ({ queryClient }: { readonly queryClient: QueryClient }): void => {
  void queryClient.query({ ...recentOrdersQuery, staleTime: "static" }).catch(noop)
}

const NoOrders = (): JSX.Element => {
  const t = useTranslations("components.custom.recent-orders")

  return (
    <Empty className="border p-6">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Receipt />
        </EmptyMedia>
        <EmptyTitle>{t("none.title")}</EmptyTitle>
        <EmptyDescription>{t("none.description")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <LinkButton hash={MARKETING_SECTION_IDS.PRICING} size="sm" to={ROUTES.HOME} variant="outline">
          {t("none.action")}
        </LinkButton>
      </EmptyContent>
    </Empty>
  )
}

const RecentOrdersCard = (): JSX.Element => {
  const t = useTranslations("components.custom.recent-orders")
  const tStatus = useTranslations("pages.billing.orders.status")
  const format = useFormatter()

  const orders = useSuspenseQuery(recentOrdersQuery).data.orders.slice(0, RECENT_ORDERS_LIMIT)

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
        {orders.length === 0 && <NoOrders />}
        <ul className="flex flex-col divide-y divide-border empty:hidden">
          {orders.map((order) => (
            <li className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0" key={order.id}>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-body-sm font-medium wrap-anywhere text-foreground">{order.description}</span>
                <span className="text-spec text-muted-foreground">{format.dateTime(order.placedAt, "date")}</span>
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

export const RecentOrders = (): JSX.Element => (
  <Suspense fallback={<RecentOrdersPending />}>
    <RecentOrdersCard />
  </Suspense>
)
