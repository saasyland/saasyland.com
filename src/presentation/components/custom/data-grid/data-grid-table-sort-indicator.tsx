import type { JSX } from "react"

import type { Column } from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react"

import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

const SORT_ICONS = { asc: ArrowUp, desc: ArrowDown } as const

export const DataGridTableSortIndicator = <TData extends Table["row"]>({
  column,
}: {
  readonly column: Column<Table["features"], TData>
}): JSX.Element => {
  const { table } = useDataGridTable()
  const sorted = column.getIsSorted()

  if (sorted === false) {
    return <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-muted-foreground/60" />
  }

  const Icon = SORT_ICONS[sorted]

  return (
    <span className="flex shrink-0 items-center gap-0.5 text-ring">
      <Icon aria-hidden className="size-3.5" />
      {table.state.sorting.length > 1 && (
        <span aria-hidden className="text-label tabular-nums">
          {column.getSortIndex() + 1}
        </span>
      )}
    </span>
  )
}
