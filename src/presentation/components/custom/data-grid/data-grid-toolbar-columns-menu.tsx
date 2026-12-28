import type { JSX } from "react"

import { Columns3 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

import { Button } from "~/src/presentation/components/shadcn/button"
import { DropdownMenu, DropdownMenuItem, DropdownMenuTrigger } from "~/src/presentation/components/shadcn/dropdown-menu"

export const DataGridToolbarColumnsMenu = (): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.toolbar")
  const { table } = useDataGridTable()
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
        onSelectionChange={(keys) => {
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
