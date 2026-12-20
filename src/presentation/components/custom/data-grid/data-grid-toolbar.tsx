import type { JSX } from "react"

import { RotateCcw } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useDataGridTable } from "~/src/hooks/use-data-grid-table"

import { Button } from "~/src/presentation/components/shadcn/button"

import { DataGridFilterChips } from "~/src/presentation/components/custom/data-grid/data-grid-filter-chips"
import { DataGridFilterMenu } from "~/src/presentation/components/custom/data-grid/data-grid-filter-menu"
import { DataGridSearch } from "~/src/presentation/components/custom/data-grid/data-grid-search"
import { DataGridToolbarColumnsMenu } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar-columns-menu"
import { DataGridToolbarDensityToggle } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar-density-toggle"
import { DataGridToolbarExportButton } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar-export-button"

export const DataGridToolbar = (): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.toolbar")
  const {
    meta: { announce, collectRows, isChanged, reset, searchLabel },
    table,
  } = useDataGridTable()

  return (
    <div className="@container/toolbar flex flex-col border-b border-border/70" data-slot="data-grid-toolbar">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
        {typeof searchLabel === "string" && <DataGridSearch label={searchLabel} />}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <DataGridToolbarDensityToggle />
          <DataGridToolbarColumnsMenu />
          <DataGridToolbarExportButton rows={() => collectRows(table)} size="default">
            <span className="@max-5xl/toolbar:sr-only">{t("export")}</span>
          </DataGridToolbarExportButton>
          <Button
            isDisabled={!isChanged}
            onPress={() => {
              reset()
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
        <DataGridFilterMenu />
        <DataGridFilterChips />
      </div>
    </div>
  )
}
