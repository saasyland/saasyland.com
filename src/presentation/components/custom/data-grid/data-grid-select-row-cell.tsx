import type { JSX } from "react"

import type { CellContext } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridRowSelect } from "~/src/hooks/data-grid/use-data-grid-row-select"

import { Checkbox } from "~/src/presentation/components/shadcn/checkbox"

export const DataGridSelectRowCell = <TData extends Table["row"]>({ row }: CellContext<Table["features"], TData>): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.selection")
  const { onChange, onPress } = useDataGridRowSelect(row)

  return (
    <Checkbox
      aria-label={t("selectRow")}
      isDisabled={!row.getCanSelect()}
      isSelected={row.getIsSelected()}
      onChange={onChange}
      onPress={onPress}
    />
  )
}
