import { useFormatter, useTranslations } from "use-intl/react"

import { DATA_GRID_FILTER } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFilter } from "~/src/integrations/tanstack-table/table.features"
import { type DataGridFilterColumn, dateRangeOf, numberRangeOf, textOf, valuesOf } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

const SUMMARY_LABELS_MAX = 2

const BOUNDS = { AT_LEAST: "atLeast", AT_MOST: "atMost", BETWEEN: "between" } as const

const shown = ({ show, value }: { readonly show: (value: number) => string; readonly value: number | undefined }): string =>
  typeof value === "number" ? show(value) : ""

const boundsOf = ({
  high,
  low,
}: {
  readonly high: number | undefined
  readonly low: number | undefined
}): (typeof BOUNDS)[keyof typeof BOUNDS] => {
  if (typeof low === "number") {
    return typeof high === "number" ? BOUNDS.BETWEEN : BOUNDS.AT_LEAST
  }

  return BOUNDS.AT_MOST
}

interface FilterSummaryOptions<TData extends DataGridRow> {
  readonly column: DataGridFilterColumn<TData>
  readonly filter: DataGridFilter
}

export const useDataGridFilterSummary = (): (<TData extends DataGridRow>(options: FilterSummaryOptions<TData>) => string) => {
  const t = useTranslations("components.custom.data-grid.filters")
  const format = useFormatter()

  return ({ column, filter }) => {
    if (filter.kind === DATA_GRID_FILTER.TEXT) {
      return t("text.summary", { value: textOf(column) })
    }

    if (filter.kind === DATA_GRID_FILTER.NUMBER_RANGE) {
      const { max, min } = numberRangeOf(column)

      return t(`range.${boundsOf({ high: max, low: min })}`, {
        max: shown({ show: format.number, value: max }),
        min: shown({ show: format.number, value: min }),
      })
    }

    if (filter.kind === DATA_GRID_FILTER.DATE_RANGE) {
      const { from, to } = dateRangeOf(column)
      const day = (moment: number): string => format.dateTime(moment, "date")

      return t(`date.${boundsOf({ high: to, low: from })}`, {
        from: shown({ show: day, value: from }),
        to: shown({ show: day, value: to }),
      })
    }

    const values = new Set(valuesOf(column))
    const labels = filter.options.filter((option) => values.has(option.value)).map((option) => option.label)

    if (labels.length > SUMMARY_LABELS_MAX) {
      return t("options.summary", { count: labels.length })
    }

    return format.list(labels, { type: "disjunction" })
  }
}
