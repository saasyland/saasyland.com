import { useTranslations } from "use-intl/react"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { dateRangeOf, numberRangeOf, textOf, valuesOf } from "~/src/integrations/tanstack-table/table.filters"
import type { Table } from "~/src/integrations/tanstack-table/table.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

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

export const useDataGridFilterSummary = () => {
  const t = useTranslations("components.custom.data-grid.filters")
  const format = useFormat()

  const day = (value: number): string => format.date({ format: I18N.FORMATS.dateTime.date, value })

  return <TData extends Table["row"]>({
    column,
    filter,
  }: {
    readonly column: Table<TData>["column"]
    readonly filter: Table["filter"]
  }): string => {
    if (filter.kind === TABLE.FILTER.TEXT) {
      return t("text.summary", { value: textOf(column) })
    }

    if (filter.kind === TABLE.FILTER.NUMBER_RANGE) {
      const { max, min } = numberRangeOf(column)

      return t(`range.${boundsOf({ high: max, low: min })}`, {
        max: shown({ show: format.number, value: max }),
        min: shown({ show: format.number, value: min }),
      })
    }

    if (filter.kind === TABLE.FILTER.DATE_RANGE) {
      const { from, to } = dateRangeOf(column)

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

    return format.list(labels, I18N.FORMATS.list.disjunction)
  }
}
