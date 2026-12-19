import type { JSX } from "react"

import { Columns3 } from "lucide-react"
import type { Selection } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import type { DataGridRow, DataGridTableInstance } from "~/src/integrations/tanstack-table/table.types"

import { Button } from "~/src/presentation/components/shadcn/button"
import { DropdownMenu, DropdownMenuItem, DropdownMenuTrigger } from "~/src/presentation/components/shadcn/dropdown-menu"

export const DataGridToolbarColumnsMenu = <TData extends DataGridRow>({
  table,
}: {
  readonly table: DataGridTableInstance<TData>
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.toolbar")
  const hideable = table.getAllLeafColumns().filter((column) => column.getCanHide())

  return (
    <DropdownMenuTrigger>
      <Button variant="outline">
        <Columns3 aria-hidden />
        <span className="@max-5xl/toolbar:sr-only">{t("columns")}</span>
      </Button>
      <DropdownMenu
        aria-label={t("columns")}
        className="min-w-48"
        disallowEmptySelection
        onSelectionChange={(keys: Selection) => {
          table.setColumnVisibility((visibility) => ({
            ...visibility,
            ...Object.fromEntries(hideable.map((column) => [column.id, keys === "all" || keys.has(column.id)])),
          }))
        }}
        placement="bottom end"
        selectedKeys={hideable.filter((column) => column.getIsVisible()).map((column) => column.id)}
        selectionMode="multiple"
      >
        {hideable.map((column) => (
          <DropdownMenuItem id={column.id} key={column.id} textValue={columnLabel(column)}>
            {columnLabel(column)}
          </DropdownMenuItem>
        ))}
      </DropdownMenu>
    </DropdownMenuTrigger>
  )
}
