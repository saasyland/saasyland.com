import type { JSX } from "react"

import type { HeaderContext } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { Checkbox } from "~/src/presentation/components/shadcn/checkbox"

export const DataGridSelectAllHeader = <TData extends DataGridRow>({ table }: HeaderContext<DataGridFeatures, TData>): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.selection")

  return (
    <Checkbox
      aria-label={t("selectPage")}
      isIndeterminate={!table.getIsAllPageRowsSelected() && table.getIsSomePageRowsSelected()}
      isSelected={table.getIsAllPageRowsSelected()}
      onChange={(selected) => {
        table.toggleAllPageRowsSelected(selected)
      }}
    />
  )
}
