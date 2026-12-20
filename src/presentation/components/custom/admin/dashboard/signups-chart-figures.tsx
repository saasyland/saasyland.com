import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "use-intl/react"

import { PERIOD_DAYS, type Period } from "~/src/modules/_core/constants/time-series"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

export const SignupsChartFigures = ({ period }: { readonly period: Period }): JSX.Element => {
  const t = useTranslations("dashboard.auth.signups")
  const tChart = useTranslations("pages.admin.dashboard.chart")
  const format = useFormatter()

  const { bucket, points, previous, total } = useSuspenseQuery(userSignupsQuery({ period })).data
  const count = (value: number): string => format.number(value)

  return (
    <>
      <p className="text-headline-support text-foreground tabular-nums">{t("total", { count: total })}</p>
      <TimeSeriesChart
        bucket={bucket}
        formatTick={count}
        formatValue={count}
        label={t("series")}
        points={points}
        previous={{ label: tChart("previous", { days: PERIOD_DAYS[period] }), points: previous.points }}
      />
    </>
  )
}
