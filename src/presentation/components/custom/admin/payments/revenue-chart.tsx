import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import type { Period } from "~/src/modules/_core/constants/time-series"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/src/presentation/components/shadcn/tabs"

import { ViewAllLink } from "~/src/presentation/components/custom/admin/dashboard/view-all-link"
import { RevenueChartCurrency } from "~/src/presentation/components/custom/admin/payments/revenue-chart-currency"
import { RevenueChartEmpty } from "~/src/presentation/components/custom/admin/payments/revenue-chart-empty"

import { ROUTES } from "~/src/routes"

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
        {currencies.length === 0 && <RevenueChartEmpty />}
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
                <RevenueChartCurrency bucket={bucket} period={period} revenue={revenue} />
              </TabsContent>
            ))}
          </Tabs>
        )}
      </CardContent>
    </Card>
  )
}
