import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { UserPlus } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { PERIOD_DAYS, type Period } from "~/src/modules/_core/constants/time-series"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

import { TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"
import { ViewAllLink } from "~/src/presentation/components/custom/admin/dashboard/view-all-link"

import { ROUTES } from "~/src/routes"

const NoSignups = (): JSX.Element => {
  const t = useTranslations("dashboard.auth.signups.empty")

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <UserPlus />
        </EmptyMedia>
        <EmptyTitle>{t("title")}</EmptyTitle>
        <EmptyDescription>{t("description")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

export const SignupsChart = ({ period }: { readonly period: Period }): JSX.Element => {
  const t = useTranslations("dashboard.auth.signups")
  const tChart = useTranslations("pages.admin.dashboard.chart")
  const format = useFormatter()

  const { bucket, points, previous, total } = useSuspenseQuery(userSignupsQuery({ period })).data
  const count = (value: number): string => format.number(value)

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
        <CardAction>
          <ViewAllLink section={t("title")} to={ROUTES.ADMIN.USERS.ALL} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {total + previous.total === 0 && <NoSignups />}
        {total + previous.total > 0 && (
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
        )}
      </CardContent>
    </Card>
  )
}
