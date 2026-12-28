import type { JSX } from "react"

import { type DateDuration, today } from "@internationalized/date"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { dateRangeOf, dayOf, dayRange } from "~/src/integrations/tanstack-table/table.filters"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"

import { useTimeZoneName } from "~/src/hooks/intl/use-time-zone-name"

import { Button } from "~/src/presentation/components/shadcn/button"
import { RangeCalendar } from "~/src/presentation/components/shadcn/calendar"

const PRESET_SPANS = {
  [TIME_SERIES.BUCKET.DAY]: (days: number) => ({ days }),
  [TIME_SERIES.BUCKET.MONTH]: (months: number) => ({ months }),
} as const satisfies Record<TimeSeries["bucket"], (count: number) => DateDuration>

export const DataGridFilterDateRangeFilter = <TData extends Table["row"]>({
  column,
}: {
  readonly column: Table<TData>["column"]
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters.date")
  const timeZone = useTimeZoneName()
  const { from, to } = dateRangeOf(column)
  const days = typeof from === "number" &&
    typeof to === "number" && { defaultValue: { end: dayOf({ moment: to, timeZone }), start: dayOf({ moment: from, timeZone }) } }

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="flex flex-wrap gap-1.5 sm:w-36 sm:flex-col sm:border-r sm:border-border sm:pr-3">
        {TIME_SERIES.RANGES.map((range) => {
          const { bucket, count } = TIME_SERIES.RANGE_BUCKETS[range]

          return (
            <Button
              className="sm:justify-start"
              key={range}
              onPress={() => {
                const end = today(timeZone)
                const start = end.subtract(PRESET_SPANS[bucket](count)).add({ days: 1 })
                column.setFilterValue(dayRange({ end, start, timeZone }))
              }}
              size="xs"
              variant="outline"
            >
              {t(`last.${bucket}`, { count })}
            </Button>
          )
        })}
      </div>
      <RangeCalendar
        aria-label={columnLabel(column)}
        className="mx-auto sm:mx-0"
        key={`${from}-${to}`}
        onChange={(value) => {
          column.setFilterValue(dayRange({ end: value.end, start: value.start, timeZone }))
        }}
        {...days}
      />
    </div>
  )
}
