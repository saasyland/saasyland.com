import type { JSX } from "react"

import type { Column } from "@tanstack/react-table"
import { ArrowDown, ArrowUp, X } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridTable } from "~/src/hooks/use-data-grid-table"

import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator } from "~/src/presentation/components/shadcn/dropdown-menu"

const SORT_ACTION = {
  ASCENDING: "sort-ascending",
  CLEAR: "clear-sort",
  DESCENDING: "sort-descending",
} as const

export const DataGridColumnMenuSortItems = ({ column }: { readonly column: Column<DataGridFeatures, DataGridRow> }): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.column")
  const {
    meta: { announce },
  } = useDataGridTable()
  const label = columnLabel(column)

  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuItem
          id={SORT_ACTION.ASCENDING}
          onAction={() => {
            column.toggleSorting(false)
            announce(t("sortedAscending", { column: label }))
          }}
          textValue={t("sortAscending")}
        >
          <ArrowUp aria-hidden />
          {t("sortAscending")}
        </DropdownMenuItem>
        <DropdownMenuItem
          id={SORT_ACTION.DESCENDING}
          onAction={() => {
            column.toggleSorting(true)
            announce(t("sortedDescending", { column: label }))
          }}
          textValue={t("sortDescending")}
        >
          <ArrowDown aria-hidden />
          {t("sortDescending")}
        </DropdownMenuItem>
        <DropdownMenuItem
          id={SORT_ACTION.CLEAR}
          isDisabled={column.getIsSorted() === false}
          onAction={() => {
            column.clearSorting()
            announce(t("sortCleared", { column: label }))
          }}
          textValue={t("clearSort")}
        >
          <X aria-hidden />
          {t("clearSort")}
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
    </>
  )
}
