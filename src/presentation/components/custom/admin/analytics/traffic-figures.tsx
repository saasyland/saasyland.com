import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { AnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.types"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"
import type { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"

import { useFormat } from "~/src/hooks/intl/use-format"

import { EmptyPanel } from "~/src/presentation/components/custom/admin/analytics/empty-panel"
import { TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

interface TrafficFiguresProps {
  readonly traffic: Extract<AnalyticsEngine["traffic"], { outcome: typeof READ_OUTCOME.READY }>
}

export const TrafficFigures = ({ traffic }: TrafficFiguresProps): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.traffic")
  const format = useFormat()

  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-4">
        {ANALYTICS.TRAFFIC.FIGURES.map((figure) => (
          <div key={figure}>
            <dt className="text-label text-muted-foreground uppercase">{t(figure)}</dt>
            <dd className="mt-1 text-headline-support text-foreground tabular-nums">{format.number(traffic.totals[figure])}</dd>
          </div>
        ))}
      </dl>
      {traffic.totals.views === 0 && <EmptyPanel>{t("empty")}</EmptyPanel>}
      {traffic.totals.views > 0 && <TimeSeriesChart bucket={traffic.bucket} label={t("series")} points={traffic.points} />}
    </div>
  )
}
