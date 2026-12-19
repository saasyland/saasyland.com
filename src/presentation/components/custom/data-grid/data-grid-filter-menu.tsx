import { type JSX, useState } from "react"

import { ListFilter } from "lucide-react"
import { Dialog } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_FILTER } from "~/src/integrations/tanstack-table/table.features"
import { filterableColumns } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow, DataGridTableInstance } from "~/src/integrations/tanstack-table/table.types"

import { cn } from "~/src/lib/cn"

import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Button } from "~/src/presentation/components/shadcn/button"
import { Popover, PopoverTrigger } from "~/src/presentation/components/shadcn/popover"

import { DataGridFilterColumnChooser } from "~/src/presentation/components/custom/data-grid/data-grid-filter-column-chooser"
import { DataGridFilterEditor } from "~/src/presentation/components/custom/data-grid/data-grid-filter-editor"

export const DataGridFilterMenu = <TData extends DataGridRow>({ table }: { readonly table: DataGridTableInstance<TData> }): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters")
  const [columnId, setColumnId] = useState<string>()
  const filterable = filterableColumns(table)
  const editing = filterable.find(({ column }) => column.id === columnId)
  const active = table.state.columnFilters.length

  return (
    <PopoverTrigger
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          setColumnId(undefined)
        }
      }}
    >
      <Button variant="outline">
        <ListFilter aria-hidden />
        {t("filter")}
        {active > 0 && (
          <Badge className="h-4.5 px-1.5 tabular-nums" variant="accent">
            {active}
          </Badge>
        )}
      </Button>
      <Popover className={cn("w-72 p-2", { "sm:w-auto": editing?.filter.kind === DATA_GRID_FILTER.DATE_RANGE })} placement="bottom start">
        <Dialog aria-label={t("filter")} className="outline-hidden">
          {editing === undefined && <DataGridFilterColumnChooser filterable={filterable} onChoose={setColumnId} />}
          {editing !== undefined && (
            <DataGridFilterEditor
              column={editing.column}
              filter={editing.filter}
              onBack={() => {
                setColumnId(undefined)
              }}
            />
          )}
        </Dialog>
      </Popover>
    </PopoverTrigger>
  )
}
