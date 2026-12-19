import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { filterableColumns } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow, DataGridTableInstance } from "~/src/integrations/tanstack-table/table.types"

import { Button } from "~/src/presentation/components/shadcn/button"

import { DataGridFilterChip } from "~/src/presentation/components/custom/data-grid/data-grid-filter-chip"

export const DataGridFilterChips = <TData extends DataGridRow>({
  table,
}: {
  readonly table: DataGridTableInstance<TData>
}): JSX.Element | undefined => {
  const t = useTranslations("components.custom.data-grid.filters")
  const active = filterableColumns(table).filter(({ column }) => column.getIsFiltered())

  if (active.length === 0) {
    return
  }

  return (
    <fieldset aria-label={t("active")} className="flex min-w-0 flex-wrap items-center gap-2">
      {active.map(({ column, filter }) => (
        <DataGridFilterChip column={column} filter={filter} key={column.id} />
      ))}
      <Button
        onPress={() => {
          table.resetColumnFilters(true)
        }}
        variant="ghost"
      >
        {t("clearAll")}
      </Button>
    </fieldset>
  )
}
