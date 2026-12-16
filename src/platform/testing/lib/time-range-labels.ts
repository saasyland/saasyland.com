import { createTranslator } from "use-intl"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { type SeriesRange, TIME_RANGE_BUCKETS, type TimeRange } from "~/src/modules/_core/constants/time-series"

import dataGridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import rangePickerMessages from "~/messages/en-US/components.custom.range-picker.json" with { type: "json" }

const picker = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: rangePickerMessages })
const presets = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: dataGridMessages.filters.date })

export const rangeLabel = (range: SeriesRange): string => {
  const { bucket, count } = TIME_RANGE_BUCKETS[range]

  return picker(`span.${bucket}`, { count })
}

export const presetLabel = (range: TimeRange): string => {
  const { bucket, count } = TIME_RANGE_BUCKETS[range]

  return presets(`last.${bucket}`, { count })
}
