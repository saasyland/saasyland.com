import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"

import { DashboardCardHeader } from "~/src/presentation/components/custom/admin/dashboard/dashboard-card-header"
import { SignupsChartEmpty } from "~/src/presentation/components/custom/admin/dashboard/signups-chart-empty"
import { SignupsChartFigures } from "~/src/presentation/components/custom/admin/dashboard/signups-chart-figures"

import { ROUTES } from "~/src/routes"

export const SignupsChart = ({ period }: { readonly period: TimeSeries["period"] }): JSX.Element => {
  const t = useTranslations("dashboard.auth.signups")

  const { previous, total } = useSuspenseQuery(userSignupsQuery({ period })).data

  return (
    <Card>
      <DashboardCardHeader description={t("description")} title={t("title")} to={ROUTES.ADMIN.USERS.ALL} />
      <CardContent className="flex flex-col gap-5">
        {total + previous.total === 0 ? <SignupsChartEmpty /> : <SignupsChartFigures period={period} />}
      </CardContent>
    </Card>
  )
}
