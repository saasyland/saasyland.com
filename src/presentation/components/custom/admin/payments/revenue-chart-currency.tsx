import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "use-intl/react"

import { PERIOD_DAYS, type Period } from "~/src/modules/_core/constants/time-series"
import { REVENUE_SUMMARY } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"

import { TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

interface RevenueChartCurrencyProps {
  readonly period: Period
  readonly revenue: Order["currencyRevenue"]
}

export const RevenueChartCurrency = ({ period, revenue }: RevenueChartCurrencyProps): JSX.Element => {
  const t = useTranslations("dashboard.payments.revenue")
  const tChart = useTranslations("pages.admin.dashboard.chart")
  const format = useFormatter()

  const { bucket } = useSuspenseQuery(revenueQuery({ period })).data

  const money = (value: number): string => format.number(value, { currency: revenue.currency, style: "currency" })
  const figures = { net: money(revenue.net), orders: format.number(revenue.orders), refunded: money(revenue.refunded) }

  return (
    <div className="flex flex-col gap-5">
      <dl className="flex flex-wrap gap-4 *:grow *:basis-40">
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
