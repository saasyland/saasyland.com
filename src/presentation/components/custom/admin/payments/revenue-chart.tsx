import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"

import { DashboardCardHeader } from "~/src/presentation/components/custom/admin/dashboard/dashboard-card-header"
import { RevenueChartEmpty } from "~/src/presentation/components/custom/admin/payments/revenue-chart-empty"
import { RevenueChartTabs } from "~/src/presentation/components/custom/admin/payments/revenue-chart-tabs"

import { ROUTES } from "~/src/routes"

export const RevenueChart = ({ period }: { readonly period: TimeSeries["period"] }): JSX.Element => {
  const t = useTranslations("dashboard.payments.revenue")

  const { currencies } = useSuspenseQuery(revenueQuery({ period })).data

  return (
    <Card>
      <DashboardCardHeader description={t("description")} title={t("title")} to={ROUTES.ADMIN.ORDERS} />
      <CardContent className="flex flex-col">
        {currencies.length === 0 ? <RevenueChartEmpty /> : <RevenueChartTabs currencies={currencies} period={period} />}
      </CardContent>
    </Card>
  )
}
