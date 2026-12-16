import type { JSX } from "react"

import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts"
import { useFormatter } from "use-intl/react"

import { TIME_BUCKET, type TimeBucket } from "~/src/modules/_core/constants/time-series"
import { type TimePoint } from "~/src/modules/_core/utils/time-series"

import { ChartContainer, ChartTooltip, ChartTooltipContent } from "~/src/presentation/components/shadcn/chart"

const SERIES_KEY = "value"

const PREVIOUS_KEY = "previous"

const CHART_MARGIN = { bottom: 0, left: 0, right: 0, top: 4 } as const

const BAR_RADIUS = 3

const TICK_GAP = 24

const PREVIOUS_DASH = "4 4"

const PREVIOUS_STROKE_WIDTH = 1.5

const BUCKET_TICKS = {
  [TIME_BUCKET.DAY]: { day: "numeric" },
  [TIME_BUCKET.MONTH]: { year: "numeric" },
} as const satisfies Record<TimeBucket, Intl.DateTimeFormatOptions>

export interface TimeSeriesBarsProps {
  readonly bucket: TimeBucket
  readonly formatTick: (value: number) => string
  readonly formatValue: (value: number) => string
  readonly label: string
  readonly points: readonly TimePoint[]
  readonly previous?: { readonly label: string; readonly points: readonly TimePoint[] }
}

export const TimeSeriesBars = ({ bucket, formatTick, formatValue, label, points, previous }: TimeSeriesBarsProps): JSX.Element => {
  const format = useFormatter()
  const config = { [PREVIOUS_KEY]: { label: previous?.label }, [SERIES_KEY]: { label } }
  const data = points.map(({ start, value }, index) => ({
    [PREVIOUS_KEY]: previous?.points[index]?.value,
    [SERIES_KEY]: value,
    tick: format.dateTime(start, "calendarMonth", BUCKET_TICKS[bucket]),
  }))

  return (
    <ChartContainer aria-hidden className="aspect-auto h-56 w-full" config={config}>
      <ComposedChart accessibilityLayer={false} data={data} margin={CHART_MARGIN}>
        <CartesianGrid vertical={false} />
        <XAxis axisLine={false} dataKey="tick" minTickGap={TICK_GAP} tickLine={false} />
        <YAxis axisLine={false} tickFormatter={formatTick} tickLine={false} width="auto" />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <span className="flex flex-1 items-center justify-between gap-3">
                  <span className="text-muted-foreground">{name}</span>
                  <span className="font-medium text-foreground tabular-nums">{formatValue(Number(value))}</span>
                </span>
              )}
              hideIndicator
            />
          }
          cursor={false}
        />
        <Bar dataKey={SERIES_KEY} fill="var(--chart-1)" isAnimationActive={false} name={label} radius={BAR_RADIUS} />
        {previous && (
          <Line
            dataKey={PREVIOUS_KEY}
            dot={false}
            isAnimationActive={false}
            name={previous.label}
            stroke="var(--muted-foreground)"
            strokeDasharray={PREVIOUS_DASH}
            strokeWidth={PREVIOUS_STROKE_WIDTH}
            type="monotone"
          />
        )}
      </ComposedChart>
    </ChartContainer>
  )
}
