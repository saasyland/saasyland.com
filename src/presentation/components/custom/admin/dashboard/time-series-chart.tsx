import { type ComponentProps, type JSX, Suspense } from "react"

import { lazyRouteComponent } from "@tanstack/react-router"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"

import { useFormat } from "~/src/hooks/intl/use-format"

import { TimeSeriesChartPending } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart-pending"
import { TimeSeriesTooltip } from "~/src/presentation/components/custom/admin/dashboard/time-series-tooltip"

const BUCKET_LABELS = {
  [TIME_SERIES.BUCKET.DAY]: I18N.FORMATS.dateTime.calendarDate,
  [TIME_SERIES.BUCKET.MONTH]: I18N.FORMATS.dateTime.calendarMonthLong,
} as const

export const TimeSeriesBars = lazyRouteComponent(
  () => import("~/src/presentation/components/custom/admin/dashboard/time-series-bars"),
  "TimeSeriesBars",
)

export const TimeSeriesChart = (props: Readonly<Omit<ComponentProps<typeof TimeSeriesBars>, "content">>): JSX.Element => {
  const { bucket, currency, label, points, previous } = props
  const format = useFormat()

  const formatValue = (amount: number): string => (currency ? format.currency({ amount, currency }) : format.number(amount))

  return (
    <figure className="flex flex-col gap-3">
      <Suspense fallback={<TimeSeriesChartPending />}>
        <TimeSeriesBars content={<TimeSeriesTooltip formatValue={formatValue} />} {...props} />
      </Suspense>
      {previous && (
        <div aria-hidden className="flex flex-wrap items-center gap-x-4 gap-y-1 text-spec text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-chart-1" />
            {label}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 border-t-2 border-dashed border-muted-foreground" />
            {previous.label}
          </span>
        </div>
      )}
      <figcaption className="sr-only">
        <table>
          <caption>{label}</caption>
          {previous && (
            <thead>
              <tr>
                <td />
                <th scope="col">{label}</th>
                <th scope="col">{previous.label}</th>
              </tr>
            </thead>
          )}
          <tbody>
            {points.map(({ start, value }, index) => (
              <tr key={start}>
                <th scope="row">{format.date({ format: BUCKET_LABELS[bucket], value: start })}</th>
                <td>{formatValue(value)}</td>
                {previous && <td>{formatValue(previous.points[index]?.value ?? 0)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  )
}
