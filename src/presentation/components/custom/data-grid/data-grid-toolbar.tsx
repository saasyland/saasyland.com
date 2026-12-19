import type { JSX } from "react"

import { RotateCcw } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { DataGridDensity } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow, DataGridTableInstance } from "~/src/integrations/tanstack-table/table.types"

import { Button } from "~/src/presentation/components/shadcn/button"

import { DataGridFilterChips } from "~/src/presentation/components/custom/data-grid/data-grid-filter-chips"
import { DataGridFilterMenu } from "~/src/presentation/components/custom/data-grid/data-grid-filter-menu"
import { DataGridSearch } from "~/src/presentation/components/custom/data-grid/data-grid-search"
import { DataGridToolbarColumnsMenu } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar-columns-menu"
import { DataGridToolbarDensityToggle } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar-density-toggle"
import { DataGridToolbarExportButton } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar-export-button"

export interface DataGridToolbarProps<TData extends DataGridRow> {
  readonly announce: (message: string) => void
  readonly collectRows: () => Promise<readonly TData[]>
  readonly density: DataGridDensity
  readonly id: string
  readonly isChanged: boolean
  readonly onDensityChange: (density: DataGridDensity) => void
  readonly onReset: () => void
  readonly onSearch: (text: string) => void
  readonly search: string
  readonly searchLabel: string | undefined
  readonly table: DataGridTableInstance<TData>
}

export const DataGridToolbar = <TData extends DataGridRow>({
  announce,
  collectRows,
  density,
  id,
  isChanged,
  onDensityChange,
  onReset,
  onSearch,
  search,
  searchLabel,
  table,
}: DataGridToolbarProps<TData>): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.toolbar")

  return (
    <div className="@container/toolbar flex flex-col border-b border-border/70" data-slot="data-grid-toolbar">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
        {searchLabel !== undefined && <DataGridSearch label={searchLabel} onSearch={onSearch} search={search} />}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <DataGridToolbarDensityToggle density={density} onDensityChange={onDensityChange} />
          <DataGridToolbarColumnsMenu table={table} />
          <DataGridToolbarExportButton id={id} rows={collectRows} size="default" table={table}>
            <span className="@max-5xl/toolbar:sr-only">{t("export")}</span>
          </DataGridToolbarExportButton>
          <Button
            isDisabled={!isChanged}
            onPress={() => {
              onReset()
              announce(t("resetDone"))
            }}
            variant="ghost"
          >
            <RotateCcw aria-hidden />
            <span className="@max-5xl/toolbar:sr-only">{t("reset")}</span>
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-3 pb-2.5">
        <DataGridFilterMenu table={table} />
        <DataGridFilterChips table={table} />
      </div>
    </div>
  )
}
