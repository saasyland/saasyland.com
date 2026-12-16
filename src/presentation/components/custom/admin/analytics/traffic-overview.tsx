import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "use-intl/react"

import { ANALYTICS_STATUS } from "~/src/integrations/cloudflare/analytics-engine.constants"

import type { TimeRange } from "~/src/modules/_core/constants/time-series"

import { TRAFFIC_FIGURES } from "~/src/data/admin-analytics"

import { trafficQuery } from "~/src/lib/analytics"
import { docsPageLink } from "~/src/lib/docs-link"

import { Card } from "~/src/presentation/components/shadcn/card"

import { EmptyPanel } from "~/src/presentation/components/custom/admin/dashboard/empty-panel"
import { TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"
import { RouterLink } from "~/src/presentation/components/custom/router-link"

import { ROUTES } from "~/src/routes"

const TrafficNotice = ({
  status,
}: {
  readonly status: typeof ANALYTICS_STATUS.UNAVAILABLE | typeof ANALYTICS_STATUS.UNCONFIGURED
}): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.traffic")

  return (
    <div className="flex flex-col gap-2">
      <EmptyPanel>{t(status)}</EmptyPanel>
      {status === ANALYTICS_STATUS.UNCONFIGURED && (
        <RouterLink
          className="w-fit rounded-sm text-body-sm text-foreground underline underline-offset-4 outline-none hover:text-muted-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"
          {...docsPageLink(ROUTES.DOCS.FEATURES.ANALYTICS)}
        >
          {t("setUp")}
        </RouterLink>
      )}
    </div>
  )
}

export const TrafficOverview = ({ range }: { readonly range: TimeRange }): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.traffic")
  const format = useFormatter()
  const traffic = useSuspenseQuery(trafficQuery({ range })).data
  const count = (value: number): string => format.number(value)

  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="max-w-2xl">
        <h2 className="text-title text-foreground">{t("title")}</h2>
        <p className="mt-1 text-body-sm text-muted-foreground">{t("description")}</p>
      </div>

      {traffic.status !== ANALYTICS_STATUS.READY && <TrafficNotice status={traffic.status} />}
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
