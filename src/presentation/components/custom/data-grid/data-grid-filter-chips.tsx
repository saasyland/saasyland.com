import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { filterableColumns } from "~/src/integrations/tanstack-table/table.filters"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

import { Button } from "~/src/presentation/components/shadcn/button"

import { DataGridFilterChip } from "~/src/presentation/components/custom/data-grid/data-grid-filter-chip"

export const DataGridFilterChips = (): JSX.Element | undefined => {
  const t = useTranslations("components.custom.data-grid.filters")
  const { table } = useDataGridTable()
  const active = filterableColumns(table.getAllLeafColumns()).filter(({ column }) => column.getIsFiltered())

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
