import type { JSX } from "react"

import { X } from "lucide-react"
import { Dialog } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { DATA_GRID_FILTER } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFilter } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridFilterColumn } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridFilterSummary } from "~/src/hooks/use-data-grid-filter-summary"

import { Button } from "~/src/presentation/components/shadcn/button"
import { ButtonGroup } from "~/src/presentation/components/shadcn/button-group"
import { Popover, PopoverTrigger } from "~/src/presentation/components/shadcn/popover"

import { DataGridFilterEditor } from "~/src/presentation/components/custom/data-grid/data-grid-filter-editor"

export const DataGridFilterChip = <TData extends DataGridRow>({
  column,
  filter,
}: {
  readonly column: DataGridFilterColumn<TData>
  readonly filter: DataGridFilter
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters")
  const summary = useDataGridFilterSummary()
  const label = columnLabel(column)
  const value = summary({ column, filter })

  return (
    <ButtonGroup aria-label={label}>
      <PopoverTrigger>
        <Button aria-label={t("chip", { column: label, value })} className="max-w-72 min-w-0 text-spec" variant="outline">
          <span className="shrink-0 text-muted-foreground">{label}</span>
          <span className="truncate">{value}</span>
        </Button>
        <Popover className={cn("w-72 p-2", { "sm:w-auto": filter.kind === DATA_GRID_FILTER.DATE_RANGE })} placement="bottom start">
          <Dialog aria-label={label} className="outline-hidden">
            <DataGridFilterEditor column={column} filter={filter} />
          </Dialog>
        </Popover>
      </PopoverTrigger>
      <Button
        aria-label={t("remove", { column: label })}
        onPress={() => {
          column.setFilterValue(undefined)
        }}
        size="icon"
        variant="outline"
      >
        <X aria-hidden />
      </Button>
    </ButtonGroup>
  )
}
