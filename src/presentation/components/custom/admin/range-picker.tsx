import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"

import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

interface RangePickerProps<Range extends TimeSeries["seriesRange"]> {
  readonly onChange: (range: Range) => void
  readonly range: Range
  readonly ranges: readonly Range[]
}

export const RangePicker = <Range extends TimeSeries["seriesRange"]>({ onChange, range, ranges }: RangePickerProps<Range>): JSX.Element => {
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
          {t(`span.${TIME_SERIES.RANGE_BUCKETS[option].bucket}`, { count: TIME_SERIES.RANGE_BUCKETS[option].count })}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
