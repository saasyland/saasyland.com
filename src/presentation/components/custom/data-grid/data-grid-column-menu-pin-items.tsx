import type { JSX } from "react"

import type { Column } from "@tanstack/react-table"
import { PanelLeft, PanelRight, PinOff } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridTable } from "~/src/hooks/use-data-grid-table"

import { DropdownMenuGroup, DropdownMenuItem } from "~/src/presentation/components/shadcn/dropdown-menu"

const PIN_ACTION = {
  END: "pin-end",
  START: "pin-start",
  UNPIN: "unpin",
} as const

export const DataGridColumnMenuPinItems = ({ column }: { readonly column: Column<DataGridFeatures, DataGridRow> }): JSX.Element => {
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
        isDisabled={pinned === DATA_GRID_PIN.START}
        onAction={() => {
          column.pin(DATA_GRID_PIN.START)
          announce(t("pinnedStart", { column: label }))
        }}
        textValue={t("pinStart")}
      >
        <PanelLeft aria-hidden />
        {t("pinStart")}
      </DropdownMenuItem>
      <DropdownMenuItem
        id={PIN_ACTION.END}
        isDisabled={pinned === DATA_GRID_PIN.END}
        onAction={() => {
          column.pin(DATA_GRID_PIN.END)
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
