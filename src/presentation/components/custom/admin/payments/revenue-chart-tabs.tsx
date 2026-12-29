import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"

import { useDashboardPeriod } from "~/src/hooks/admin/use-dashboard-period"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/src/presentation/components/shadcn/tabs"

import { RevenueChartCurrency } from "~/src/presentation/components/custom/admin/payments/revenue-chart-currency"

export const RevenueChartTabs = (): JSX.Element => {
  const t = useTranslations("dashboard.payments.revenue")
  const period = useDashboardPeriod()
  const { currencies } = useSuspenseQuery(revenueQuery({ period })).data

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
          <RevenueChartCurrency revenue={revenue} />
        </TabsContent>
      ))}
    </Tabs>
  )
}
