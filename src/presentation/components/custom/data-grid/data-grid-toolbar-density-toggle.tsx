import type { JSX } from "react"

import { Rows3, Rows4 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_DENSITIES, DATA_GRID_DENSITY, type DataGridDensity } from "~/src/integrations/tanstack-table/table.features"

import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

export const DataGridToolbarDensityToggle = ({
  density,
  onDensityChange,
}: {
  readonly density: DataGridDensity
  readonly onDensityChange: (density: DataGridDensity) => void
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.toolbar")

  return (
    <ToggleGroup
      aria-label={t("density")}
      disallowEmptySelection
      onSelectionChange={(keys) => {
        for (const option of DATA_GRID_DENSITIES) {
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
      <ToggleGroupItem aria-label={t("comfortable")} id={DATA_GRID_DENSITY.COMFORTABLE}>
        <Rows3 aria-hidden />
      </ToggleGroupItem>
      <ToggleGroupItem aria-label={t("compact")} id={DATA_GRID_DENSITY.COMPACT}>
        <Rows4 aria-hidden />
      </ToggleGroupItem>
    </ToggleGroup>
  )
}
