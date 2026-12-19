import type { JSX } from "react"

import { type DateDuration, type DateValue, today } from "@internationalized/date"
import type { RangeValue } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { type DataGridFilterColumn, dateRangeOf, dayOf, dayRange } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { TIME_BUCKET, TIME_RANGES, TIME_RANGE_BUCKETS, type TimeBucket } from "~/src/modules/_core/constants/time-series"

import { useTimeZoneName } from "~/src/hooks/use-time-zone-name"

import { Button } from "~/src/presentation/components/shadcn/button"
import { RangeCalendar } from "~/src/presentation/components/shadcn/calendar"

const PRESET_SPANS = {
  [TIME_BUCKET.DAY]: (days: number) => ({ days }),
  [TIME_BUCKET.MONTH]: (months: number) => ({ months }),
} as const satisfies Record<TimeBucket, (count: number) => DateDuration>

export const DataGridFilterDateRangeFilter = <TData extends DataGridRow>({
  column,
}: {
  readonly column: DataGridFilterColumn<TData>
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters.date")
  const timeZone = useTimeZoneName()
  const { from, to } = dateRangeOf(column)
  const days = typeof from === "number" &&
    typeof to === "number" && { defaultValue: { end: dayOf({ moment: to, timeZone }), start: dayOf({ moment: from, timeZone }) } }

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="flex flex-wrap gap-1.5 sm:w-36 sm:flex-col sm:border-r sm:border-border sm:pr-3">
        {TIME_RANGES.map((range) => {
          const { bucket, count } = TIME_RANGE_BUCKETS[range]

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
        key={`${String(from)}-${String(to)}`}
        onChange={(value: RangeValue<DateValue>) => {
          column.setFilterValue(dayRange({ end: value.end, start: value.start, timeZone }))
        }}
        {...days}
      />
    </div>
  )
}
