import { type JSX, Suspense } from "react"

import { lazyRouteComponent } from "@tanstack/react-router"
import { useFormatter } from "use-intl/react"

import { TIME_BUCKET, type TimeBucket } from "~/src/modules/_core/constants/time-series"

import type { TimeSeriesBarsProps } from "~/src/presentation/components/custom/admin/dashboard/time-series-bars"
import { TimeSeriesChartPending } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart-pending"
import { TimeSeriesTooltip } from "~/src/presentation/components/custom/admin/dashboard/time-series-tooltip"

const BUCKET_LABELS = {
  [TIME_BUCKET.DAY]: { day: "numeric", year: "numeric" },
  [TIME_BUCKET.MONTH]: { month: "long", year: "numeric" },
} as const satisfies Record<TimeBucket, Intl.DateTimeFormatOptions>

export const TimeSeriesBars = lazyRouteComponent(
  () => import("~/src/presentation/components/custom/admin/dashboard/time-series-bars"),
  "TimeSeriesBars",
)

interface TimeSeriesChartProps extends Omit<TimeSeriesBarsProps, "content"> {
  readonly formatValue: (value: number) => string
}

export const TimeSeriesChart = ({ formatValue, ...props }: TimeSeriesChartProps): JSX.Element => {
  const { bucket, label, points, previous } = props
  const format = useFormatter()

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
              <tr key={start.getTime()}>
                <th scope="row">{format.dateTime(start, "calendarMonth", BUCKET_LABELS[bucket])}</th>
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
