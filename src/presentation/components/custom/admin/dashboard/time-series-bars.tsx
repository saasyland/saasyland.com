import type { ComponentProps, JSX } from "react"

import { Bar, CartesianGrid, ComposedChart, Line, Tooltip, XAxis, YAxis } from "recharts"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { Currency } from "~/src/modules/_core/types/currency"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"

import { useFormat } from "~/src/hooks/intl/use-format"

import { ChartContainer } from "~/src/presentation/components/shadcn/chart"

const SERIES_KEY = "value"

const PREVIOUS_KEY = "previous"

const CHART_MARGIN = { bottom: 0, left: 0, right: 0, top: 4 } as const

const BAR_RADIUS = 3

const TICK_GAP = 24

const PREVIOUS_DASH = "4 4"

const PREVIOUS_STROKE_WIDTH = 1.5

const BUCKET_TICKS = {
  [TIME_SERIES.BUCKET.DAY]: I18N.FORMATS.dateTime.calendarDay,
  [TIME_SERIES.BUCKET.MONTH]: I18N.FORMATS.dateTime.calendarMonth,
} as const

interface TimeSeriesBarsProps extends Readonly<Required<Pick<ComponentProps<typeof Tooltip>, "content">>> {
  readonly bucket: TimeSeries["bucket"]
  readonly currency?: Currency["code"]
  readonly label: string
  readonly points: readonly TimeSeries["point"][]
  readonly previous?: { readonly label: string; readonly points: readonly TimeSeries["point"][] }
}

export const TimeSeriesBars = ({ bucket, content, currency, label, points, previous }: TimeSeriesBarsProps): JSX.Element => {
  const format = useFormat()
  const data = points.map(({ start, value }, index) => ({
    [PREVIOUS_KEY]: previous?.points[index]?.value,
    [SERIES_KEY]: value,
    tick: format.date({ format: BUCKET_TICKS[bucket], value: start }),
  }))

  const formatTick = (amount: number): string =>
    currency ? format.currency({ amount, currency, format: I18N.FORMATS.number.compactCurrency }) : format.number(amount)

  return (
    <ChartContainer aria-hidden className="aspect-auto h-56 w-full">
      <ComposedChart accessibilityLayer={false} data={data} margin={CHART_MARGIN}>
        <CartesianGrid vertical={false} />
        <XAxis axisLine={false} dataKey="tick" minTickGap={TICK_GAP} tickLine={false} />
        <YAxis axisLine={false} tickFormatter={formatTick} tickLine={false} width="auto" />
        <Tooltip content={content} cursor={false} />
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
