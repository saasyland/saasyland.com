import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useDataGridTable } from "~/src/hooks/use-data-grid-table"

import { Button } from "~/src/presentation/components/shadcn/button"

import { DataGridToolbarExportButton } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar-export-button"

export const DataGridSelection = (): JSX.Element | undefined => {
  const t = useTranslations("components.custom.data-grid.selection")
  const {
    meta: { bulkActions: BulkActions },
    table,
  } = useDataGridTable()
  const rows = table.getSelectedRowModel().rows.map((row) => row.original)

  if (rows.length === 0) {
    return
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
      <section
        aria-label={t("region")}
        className="pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-border bg-popover py-2 pr-2 pl-3 text-popover-foreground shadow-lg"
      >
        <span aria-live="polite" className="text-sm font-medium tabular-nums">
          {t("count", { count: rows.length })}
        </span>
        <DataGridToolbarExportButton rows={() => Promise.resolve(rows)} size="sm">
          {t("export")}
        </DataGridToolbarExportButton>
        {BulkActions && <BulkActions rows={rows} />}
        <Button
          onPress={() => {
            table.resetRowSelection(true)
          }}
          size="sm"
          variant="ghost"
        >
          {t("clear")}
        </Button>
      </section>
    </div>
  )
}
