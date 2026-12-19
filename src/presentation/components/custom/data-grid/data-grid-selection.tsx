import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import type { DataGridRow, DataGridTableInstance } from "~/src/integrations/tanstack-table/table.types"

import { Button } from "~/src/presentation/components/shadcn/button"

import { DataGridToolbarExportButton } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar-export-button"

export const DataGridSelection = <TData extends DataGridRow>({
  bulkActions,
  id,
  table,
}: {
  readonly bulkActions: ((rows: readonly TData[]) => ReactNode) | undefined
  readonly id: string
  readonly table: DataGridTableInstance<TData>
}): JSX.Element | undefined => {
  const t = useTranslations("components.custom.data-grid.selection")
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
        <DataGridToolbarExportButton id={id} rows={() => Promise.resolve(rows)} size="sm" table={table}>
          {t("export")}
        </DataGridToolbarExportButton>
        {bulkActions?.(rows)}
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
