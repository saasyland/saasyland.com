import type { JSX } from "react"

import type { Column } from "@tanstack/react-table"
import { EllipsisVertical, EyeOff } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow, DataGridTableInstance } from "~/src/integrations/tanstack-table/table.types"

import { Button } from "~/src/presentation/components/shadcn/button"
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/src/presentation/components/shadcn/dropdown-menu"

import { DataGridColumnMenuMoveItems } from "~/src/presentation/components/custom/data-grid/data-grid-column-menu-move-items"
import { DataGridColumnMenuPinItems } from "~/src/presentation/components/custom/data-grid/data-grid-column-menu-pin-items"
import { DataGridColumnMenuSortItems } from "~/src/presentation/components/custom/data-grid/data-grid-column-menu-sort-items"

const HIDE_ACTION = "hide"

export const DataGridColumnMenu = <TData extends DataGridRow>({
  announce,
  column,
  table,
}: {
  readonly announce: (message: string) => void
  readonly column: Column<DataGridFeatures, TData>
  readonly table: DataGridTableInstance<TData>
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.column")
  const label = columnLabel(column)

  return (
    <DropdownMenuTrigger>
      <Button
        aria-label={t("menu", { column: label })}
        className="ml-auto opacity-0 group-hover/head:opacity-100 aria-expanded:opacity-100 data-focus-visible:opacity-100 pointer-coarse:opacity-100"
        size="icon-xs"
        variant="ghost"
      >
        <EllipsisVertical aria-hidden />
      </Button>
      <DropdownMenu className="min-w-48" placement="bottom end">
        {column.getCanSort() && <DataGridColumnMenuSortItems announce={announce} column={column} />}
        <DataGridColumnMenuPinItems announce={announce} column={column} />
        <DataGridColumnMenuMoveItems announce={announce} column={column} table={table} />
        {column.getCanHide() && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              id={HIDE_ACTION}
              onAction={() => {
                column.toggleVisibility(false)
                announce(t("hidden", { column: label }))
              }}
              textValue={t("hide")}
            >
              <EyeOff aria-hidden />
              {t("hide")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenu>
    </DropdownMenuTrigger>
  )
}
