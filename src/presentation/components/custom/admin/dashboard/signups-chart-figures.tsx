import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

export const SignupsChartFigures = ({ period }: { readonly period: TimeSeries["period"] }): JSX.Element => {
  const t = useTranslations("dashboard.auth.signups")
  const tChart = useTranslations("pages.admin.dashboard.chart")

  const { bucket, points, previous, total } = useSuspenseQuery(userSignupsQuery({ period })).data

  return (
    <>
      <p className="text-headline-support text-foreground tabular-nums">{t("total", { count: total })}</p>
      <TimeSeriesChart
        bucket={bucket}
        label={t("series")}
        points={points}
        previous={{ label: tChart("previous", { days: TIME_SERIES.RANGE_BUCKETS[period].count }), points: previous.points }}
      />
    </>
  )
}
