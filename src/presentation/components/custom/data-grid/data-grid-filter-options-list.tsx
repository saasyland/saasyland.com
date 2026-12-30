import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { REACT_ARIA } from "~/src/integrations/react-aria/react-aria.constants"
import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { valuesOf } from "~/src/integrations/tanstack-table/table.filters"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { SelectItem, SelectList } from "~/src/presentation/components/shadcn/select"

export const DataGridFilterOptionsList = <TData extends Table["row"]>({
  column,
  filter,
}: {
  readonly column: Table<TData>["column"]
  readonly filter: Extract<Table["filter"], { kind: typeof TABLE.FILTER.MULTI_SELECT | typeof TABLE.FILTER.SELECT }>
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters.options")
  const isMultiple = filter.kind === TABLE.FILTER.MULTI_SELECT

  return (
    <SelectList
      aria-label={columnLabel(column)}
      autoFocus={filter.options.length < TABLE.OPTION_SEARCH_MIN && REACT_ARIA.FOCUS_STRATEGY.FIRST}
      className="max-h-64"
      escapeKeyBehavior="none"
      onSelectionChange={(keys) => {
        const values = keys === "all" ? filter.options.map(({ value }) => value) : [...keys].map(String)
        const [chosenValue] = values

        column.setFilterValue(isMultiple ? values : chosenValue)
      }}
      renderEmptyState={() => <p className="px-1.5 py-2 text-sm text-muted-foreground">{t("none")}</p>}
      selectedKeys={valuesOf(column)}
      selectionMode={isMultiple ? "multiple" : "single"}
    >
      {filter.options.map((option) => (
        <SelectItem id={option.value} key={option.value} textValue={option.label}>
          {option.label}
        </SelectItem>
      ))}
    </SelectList>
  )
}
