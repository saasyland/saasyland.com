import type { JSX } from "react"

import type { Header } from "@tanstack/react-table"
import { Button } from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { DATA_GRID_ALIGN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridTable } from "~/src/hooks/use-data-grid-table"

import { DataGridTableSortIndicator } from "~/src/presentation/components/custom/data-grid/data-grid-table-sort-indicator"

export const DataGridHeadLabel = ({ header }: { readonly header: Header<DataGridFeatures, DataGridRow> }): JSX.Element => {
  const { table } = useDataGridTable()

  const { column } = header

  if (column.getCanSort()) {
    return (
      <Button
        className={cn(
          "-mx-1 flex min-w-0 cursor-pointer items-center gap-1.5 rounded-sm px-1 py-0.5 text-left transition-colors duration-200 ease-exp outline-none hover:text-foreground data-focus-visible:ring-2 data-focus-visible:ring-ring/50",
          { "flex-row-reverse text-right": column.columnDef.meta?.align === DATA_GRID_ALIGN.END },
        )}
        onPress={(event) => {
          column.toggleSorting(undefined, event.shiftKey)
        }}
      >
        <span className="line-clamp-2 min-w-0" data-slot="data-grid-header-label">
          <table.FlexRender header={header} />
        </span>
        <DataGridTableSortIndicator column={column} sorts={table.state.sorting.length} />
      </Button>
    )
  }

  if (typeof column.columnDef.header === "string") {
    return (
      <span className="line-clamp-2 min-w-0" data-slot="data-grid-header-label">
        {columnLabel(column)}
      </span>
    )
  }

  return <table.FlexRender header={header} />
}
