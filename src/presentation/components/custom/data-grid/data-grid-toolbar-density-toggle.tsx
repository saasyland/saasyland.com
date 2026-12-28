import type { JSX } from "react"

import { Rows3, Rows4 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

export const DataGridToolbarDensityToggle = (): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.toolbar")
  const {
    meta: { density, onDensityChange },
  } = useDataGridTable()

  return (
    <ToggleGroup
      aria-label={t("density")}
      disallowEmptySelection
      onSelectionChange={(keys) => {
        for (const option of TABLE.DENSITIES) {
          if (keys.has(option)) {
            onDensityChange(option)
          }
        }
      }}
      selectedKeys={[density]}
      selectionMode="single"
      spacing={0}
      variant="outline"
    >
      <ToggleGroupItem aria-label={t("comfortable")} id={TABLE.DENSITY.COMFORTABLE}>
        <Rows3 aria-hidden />
      </ToggleGroupItem>
      <ToggleGroupItem aria-label={t("compact")} id={TABLE.DENSITY.COMPACT}>
        <Rows4 aria-hidden />
      </ToggleGroupItem>
    </ToggleGroup>
  )
}
