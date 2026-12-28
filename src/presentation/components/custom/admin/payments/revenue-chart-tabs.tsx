import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import type { Order } from "~/src/modules/order/order.types"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/src/presentation/components/shadcn/tabs"

import { RevenueChartCurrency } from "~/src/presentation/components/custom/admin/payments/revenue-chart-currency"

interface RevenueChartTabsProps extends Pick<Order["revenue"], "currencies"> {
  readonly period: TimeSeries["period"]
}

export const RevenueChartTabs = ({ currencies, period }: RevenueChartTabsProps): JSX.Element => {
  const t = useTranslations("dashboard.payments.revenue")

  return (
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
          <RevenueChartCurrency period={period} revenue={revenue} />
        </TabsContent>
      ))}
    </Tabs>
  )
}
