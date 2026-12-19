import { type JSX, useRef } from "react"

import type { CellContext } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { Checkbox } from "~/src/presentation/components/shadcn/checkbox"

export const DataGridSelectRowCell = <TData extends DataGridRow>({ row }: CellContext<DataGridFeatures, TData>): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.selection")
  const pressedWithShift = useRef(false)

  return (
    <Checkbox
      aria-label={t("selectRow")}
      isDisabled={!row.getCanSelect()}
      isSelected={row.getIsSelected()}
      onChange={(checked) => {
        row.getToggleSelectedHandler()({ shiftKey: pressedWithShift.current, target: { checked } })
      }}
      onPress={({ shiftKey }) => {
        pressedWithShift.current = shiftKey
      }}
    />
  )
}
