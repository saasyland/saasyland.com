import type { JSX } from "react"

import type { Column } from "@tanstack/react-table"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { columnLabel, columnRegion, reorderColumn } from "~/src/integrations/tanstack-table/table.columns"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow, DataGridTableInstance } from "~/src/integrations/tanstack-table/table.types"

import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator } from "~/src/presentation/components/shadcn/dropdown-menu"

const MOVE_ACTION = {
  END: "move-end",
  START: "move-start",
} as const

const PREVIOUS = -1

const NEXT = 1

export const DataGridColumnMenuMoveItems = <TData extends DataGridRow>({
  announce,
  column,
  table,
}: {
  readonly announce: (message: string) => void
  readonly column: Column<DataGridFeatures, TData>
  readonly table: DataGridTableInstance<TData>
}): JSX.Element | undefined => {
  const t = useTranslations("components.custom.data-grid.column")
  const region = columnRegion({ column, table })
  const position = region.indexOf(column)
  const previous = region[position + PREVIOUS]
  const next = region[position + NEXT]

  if (previous === undefined && next === undefined) {
    return
  }

  const moveOnto = (target: Column<DataGridFeatures, TData>): void => {
    announce(t(reorderColumn({ column, table, target }), { column: columnLabel(column), target: columnLabel(target) }))
  }

  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        {previous !== undefined && (
          <DropdownMenuItem
            id={MOVE_ACTION.START}
            onAction={() => {
              moveOnto(previous)
            }}
            textValue={t("moveStart")}
          >
            <ArrowLeft aria-hidden />
            {t("moveStart")}
          </DropdownMenuItem>
        )}
        {next !== undefined && (
          <DropdownMenuItem
            id={MOVE_ACTION.END}
            onAction={() => {
              moveOnto(next)
            }}
            textValue={t("moveEnd")}
          >
            <ArrowRight aria-hidden />
            {t("moveEnd")}
          </DropdownMenuItem>
        )}
      </DropdownMenuGroup>
    </>
  )
}
