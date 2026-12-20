import { useRef } from "react"

import type { Row } from "@tanstack/react-table"
import type { PressEvent } from "react-aria-components"

import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

export const useDataGridRowSelect = <TData extends DataGridRow>(row: Row<DataGridFeatures, TData>) => {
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
