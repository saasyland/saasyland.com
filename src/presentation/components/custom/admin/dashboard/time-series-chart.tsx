import { type JSX, Suspense } from "react"

import { lazyRouteComponent } from "@tanstack/react-router"
import { useFormatter, useTranslations } from "use-intl/react"

import { type SeriesRange, TIME_BUCKET, TIME_RANGE_BUCKETS, type TimeBucket } from "~/src/modules/_core/constants/time-series"

import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

import type { TimeSeriesBarsProps } from "~/src/presentation/components/custom/admin/dashboard/time-series-bars"
import { TimeSeriesChartPending } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart-pending"

const BUCKET_LABELS = {
  [TIME_BUCKET.DAY]: { day: "numeric", year: "numeric" },
  [TIME_BUCKET.MONTH]: { month: "long", year: "numeric" },
} as const satisfies Record<TimeBucket, Intl.DateTimeFormatOptions>

interface RangePickerProps<Range extends SeriesRange> {
  readonly onChange: (range: Range) => void
  readonly range: Range
  readonly ranges: readonly Range[]
}

export const RangePicker = <Range extends SeriesRange>({ onChange, range, ranges }: RangePickerProps<Range>): JSX.Element => {
  const t = useTranslations("components.custom.range-picker")

  return (
    <ToggleGroup
      aria-label={t("label")}
      disallowEmptySelection
      onSelectionChange={(keys) => {
        for (const option of ranges) {
          if (keys.has(option)) {
            onChange(option)
          }
        }
      }}
      selectedKeys={[range]}
      selectionMode="single"
      size="sm"
      spacing={0}
      variant="outline"
    >
      {ranges.map((option) => (
        <ToggleGroupItem className="h-9 px-3" id={option} key={option}>
          {t(`span.${TIME_RANGE_BUCKETS[option].bucket}`, { count: TIME_RANGE_BUCKETS[option].count })}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export const TimeSeriesBars = lazyRouteComponent(
  () => import("~/src/presentation/components/custom/admin/dashboard/time-series-bars"),
  "TimeSeriesBars",
)

export const TimeSeriesChart = (props: TimeSeriesBarsProps): JSX.Element => {
  const { bucket, formatValue, label, points, previous } = props
  const format = useFormatter()

  return (
    <figure className="flex flex-col gap-3">
      <Suspense fallback={<TimeSeriesChartPending />}>
        <TimeSeriesBars {...props} />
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
