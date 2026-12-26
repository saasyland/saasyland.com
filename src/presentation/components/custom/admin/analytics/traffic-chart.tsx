import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { Traffic } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"

import { EmptyPanel } from "~/src/presentation/components/custom/admin/analytics/empty-panel"
import { TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

interface TrafficChartProps {
  readonly traffic: Extract<Traffic, { readonly totals: unknown }>
}

export const TrafficChart = ({ traffic }: TrafficChartProps): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.traffic")
  const format = useFormatter()

  if (traffic.totals.views === 0) {
    return <EmptyPanel>{t("empty")}</EmptyPanel>
  }

  const count = (value: number): string => format.number(value)

  return <TimeSeriesChart bucket={traffic.bucket} formatTick={count} formatValue={count} label={t("series")} points={traffic.points} />
}
