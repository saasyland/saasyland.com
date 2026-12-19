import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useFormatter, useTranslations } from "use-intl/react"

import { ANALYTICS_STATUS } from "~/src/integrations/cloudflare/analytics-engine.constants"

import { TRAFFIC_FIGURES } from "~/src/data/admin-analytics"

import { trafficQuery } from "~/src/lib/analytics"

import { Card } from "~/src/presentation/components/shadcn/card"

import { TrafficOverviewNotice } from "~/src/presentation/components/custom/admin/analytics/traffic-overview-notice"
import { EmptyPanel } from "~/src/presentation/components/custom/admin/dashboard/empty-panel"
import { TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

const route = getRouteApi("/admin/analytics")

export const TrafficOverview = (): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.traffic")
  const format = useFormatter()
  const range = route.useSearch({ select: (search) => search.range })
  const traffic = useSuspenseQuery(trafficQuery({ range })).data
  const count = (value: number): string => format.number(value)

  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="max-w-2xl">
        <h2 className="text-title text-foreground">{t("title")}</h2>
        <p className="mt-1 text-body-sm text-muted-foreground">{t("description")}</p>
      </div>

      {traffic.status !== ANALYTICS_STATUS.READY && <TrafficOverviewNotice status={traffic.status} />}
      {traffic.status === ANALYTICS_STATUS.READY && (
        <div className="flex flex-col gap-5">
          <dl className="grid grid-cols-2 gap-4">
            {TRAFFIC_FIGURES.map((figure) => (
              <div key={figure}>
                <dt className="text-label text-muted-foreground uppercase">{t(figure)}</dt>
                <dd className="mt-1 text-headline-support text-foreground tabular-nums">{count(traffic.totals[figure])}</dd>
              </div>
            ))}
          </dl>
          {traffic.totals.views === 0 && <EmptyPanel>{t("empty")}</EmptyPanel>}
          {traffic.totals.views > 0 && (
            <TimeSeriesChart bucket={traffic.bucket} formatTick={count} formatValue={count} label={t("series")} points={traffic.points} />
          )}
        </div>
      )}
    </Card>
  )
}
