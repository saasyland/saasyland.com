import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Banknote } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { PERIOD_DAYS, type Period, type TimeBucket } from "~/src/modules/_core/constants/time-series"
import type { Order } from "~/src/modules/order/order.types"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/src/presentation/components/shadcn/tabs"

import { TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"
import { ViewAllLink } from "~/src/presentation/components/custom/admin/dashboard/view-all-link"
import { REVENUE_SUMMARY } from "~/src/presentation/components/custom/admin/payments/revenue-chart-pending"

import { ROUTES } from "~/src/routes"

interface CurrencyRevenueProps {
  readonly bucket: TimeBucket
  readonly period: Period
  readonly revenue: Order["currencyRevenue"]
}

const CurrencyRevenue = ({ bucket, period, revenue }: CurrencyRevenueProps): JSX.Element => {
  const t = useTranslations("dashboard.payments.revenue")
  const tChart = useTranslations("pages.admin.dashboard.chart")
  const format = useFormatter()
  const money = (value: number): string => format.number(value, { currency: revenue.currency, style: "currency" })
  const figures = { net: money(revenue.net), orders: format.number(revenue.orders), refunded: money(revenue.refunded) }

  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {REVENUE_SUMMARY.map((figure) => (
          <div key={figure}>
            <dt className="text-label text-muted-foreground uppercase">{t(figure)}</dt>
            <dd className="mt-1 text-headline-support text-foreground tabular-nums">{figures[figure]}</dd>
          </div>
        ))}
      </dl>
      <TimeSeriesChart
        bucket={bucket}
        formatTick={(value) => format.number(value, { currency: revenue.currency, notation: "compact", style: "currency" })}
        formatValue={money}
        label={t("series")}
        points={revenue.points}
        previous={{ label: tChart("previous", { days: PERIOD_DAYS[period] }), points: revenue.previous.points }}
      />
    </div>
  )
}

const NoRevenue = (): JSX.Element => {
  const t = useTranslations("dashboard.payments.revenue.empty")

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Banknote />
        </EmptyMedia>
        <EmptyTitle>{t("title")}</EmptyTitle>
        <EmptyDescription>{t("description")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

export const RevenueChart = ({ period }: { readonly period: Period }): JSX.Element => {
  const t = useTranslations("dashboard.payments.revenue")

  const { bucket, currencies } = useSuspenseQuery(revenueQuery({ period })).data

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
        <CardAction>
          <ViewAllLink section={t("title")} to={ROUTES.ADMIN.ORDERS} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col">
        {currencies.length === 0 && <NoRevenue />}
        {currencies.length > 0 && (
          <Tabs key={period}>
            <TabsList aria-label={t("currencies")}>
              {currencies.map(({ currency }) => (
                <TabsTrigger className="px-2.5 font-mono text-spec" id={currency} key={currency}>
                  {currency}
                </TabsTrigger>
              ))}
            </TabsList>
            {currencies.map((revenue) => (
              <TabsContent className="mt-3" id={revenue.currency} key={revenue.currency}>
                <CurrencyRevenue bucket={bucket} period={period} revenue={revenue} />
              </TabsContent>
            ))}
          </Tabs>
        )}
      </CardContent>
    </Card>
  )
}
