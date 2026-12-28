import type { JSX } from "react"

import type { Column } from "@tanstack/react-table"
import { PanelLeft, PanelRight, PinOff } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

import { DropdownMenuGroup, DropdownMenuItem } from "~/src/presentation/components/shadcn/dropdown-menu"

const PIN_ACTION = {
  END: "pin-end",
  START: "pin-start",
  UNPIN: "unpin",
} as const

export const DataGridColumnMenuPinItems = ({ column }: { readonly column: Column<Table["features"], Table["row"]> }): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.column")
  const {
    meta: { announce },
  } = useDataGridTable()
  const label = columnLabel(column)
  const pinned = column.getIsPinned()

  return (
    <DropdownMenuGroup>
      <DropdownMenuItem
        id={PIN_ACTION.START}
        isDisabled={pinned === TABLE.PIN.START}
        onAction={() => {
          column.pin(TABLE.PIN.START)
          announce(t("pinnedStart", { column: label }))
        }}
        textValue={t("pinStart")}
      >
        <PanelLeft aria-hidden />
        {t("pinStart")}
      </DropdownMenuItem>
      <DropdownMenuItem
        id={PIN_ACTION.END}
        isDisabled={pinned === TABLE.PIN.END}
        onAction={() => {
          column.pin(TABLE.PIN.END)
          announce(t("pinnedEnd", { column: label }))
        }}
        textValue={t("pinEnd")}
      >
        <PanelRight aria-hidden />
        {t("pinEnd")}
      </DropdownMenuItem>
      <DropdownMenuItem
        id={PIN_ACTION.UNPIN}
        isDisabled={pinned === false}
        onAction={() => {
          column.pin(false)
          announce(t("unpinned", { column: label }))
        }}
        textValue={t("unpin")}
      >
        <PinOff aria-hidden />
        {t("unpin")}
      </DropdownMenuItem>
    </DropdownMenuGroup>
  )
}
