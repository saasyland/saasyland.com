import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { ORDER } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"

import { useFormat } from "~/src/hooks/intl/use-format"

import { TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

interface RevenueChartCurrencyProps {
  readonly period: TimeSeries["period"]
  readonly revenue: Order["currencyRevenue"]
}

export const RevenueChartCurrency = ({ period, revenue }: RevenueChartCurrencyProps): JSX.Element => {
  const t = useTranslations("dashboard.payments.revenue")
  const tChart = useTranslations("pages.admin.dashboard.chart")
  const format = useFormat()

  const { bucket } = useSuspenseQuery(revenueQuery({ period })).data

  const { currency, net, orders, points, previous, refunded } = revenue
  const figures = {
    net: format.currency({ amount: net, currency }),
    orders: format.number(orders),
    refunded: format.currency({ amount: refunded, currency }),
  }

  return (
    <div className="flex flex-col gap-5">
      <dl className="flex flex-wrap gap-4 *:grow *:basis-40">
        {ORDER.REVENUE_SUMMARY.map((figure) => (
          <div key={figure}>
            <dt className="text-label text-muted-foreground uppercase">{t(figure)}</dt>
            <dd className="mt-1 text-headline-support text-foreground tabular-nums">{figures[figure]}</dd>
          </div>
        ))}
      </dl>
      <TimeSeriesChart
        bucket={bucket}
        currency={currency}
        label={t("series")}
        points={points}
        previous={{ label: tChart("previous", { days: TIME_SERIES.RANGE_BUCKETS[period].count }), points: previous.points }}
      />
    </div>
  )
}
