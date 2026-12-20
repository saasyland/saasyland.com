import type { JSX } from "react"

import type { Column } from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react"

import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

const SORT_ICONS = { asc: ArrowUp, desc: ArrowDown } as const

export const DataGridTableSortIndicator = <TData extends DataGridRow>({
  column,
  sorts,
}: {
  readonly column: Column<DataGridFeatures, TData>
  readonly sorts: number
}): JSX.Element => {
  const sorted = column.getIsSorted()

  if (sorted === false) {
    return <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-muted-foreground/60" />
  }

  const Icon = SORT_ICONS[sorted]

  return (
    <span className="flex shrink-0 items-center gap-0.5 text-ring">
      <Icon aria-hidden className="size-3.5" />
      {sorts > 1 && (
        <span aria-hidden className="text-label tabular-nums">
          {column.getSortIndex() + 1}
        </span>
      )}
    </span>
  )
}
