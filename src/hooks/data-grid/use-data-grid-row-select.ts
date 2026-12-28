import { useRef } from "react"

import type { Row } from "@tanstack/react-table"
import type { PressEvent } from "react-aria-components"

import type { Table } from "~/src/integrations/tanstack-table/table.types"

export const useDataGridRowSelect = <TData extends Table["row"]>(row: Row<Table["features"], TData>) => {
  const isShiftHeld = useRef(false)

  return {
    onChange: (checked: boolean) => {
      row.getToggleSelectedHandler()({ shiftKey: isShiftHeld.current, target: { checked } })
    },

    onPress: ({ shiftKey }: PressEvent) => {
      isShiftHeld.current = shiftKey
    },
  }
}
