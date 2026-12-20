import type { ComponentProps, JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { TRAFFIC_FIGURES } from "~/src/data/admin-analytics"

import { TrafficChart } from "~/src/presentation/components/custom/admin/analytics/traffic-chart"

export const TrafficFigures = ({ traffic }: ComponentProps<typeof TrafficChart>): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.traffic")
  const format = useFormatter()

  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-4">
        {TRAFFIC_FIGURES.map((figure) => (
          <div key={figure}>
            <dt className="text-label text-muted-foreground uppercase">{t(figure)}</dt>
            <dd className="mt-1 text-headline-support text-foreground tabular-nums">{format.number(traffic.totals[figure])}</dd>
          </div>
        ))}
      </dl>
      <TrafficChart traffic={traffic} />
    </div>
  )
}
