import { type JSX, useState } from "react"

import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { useDataGrid } from "~/src/hooks/data-grid/use-data-grid"

import { DataGridEmpty } from "~/src/presentation/components/custom/data-grid/data-grid-empty"
import { DataGridMissingPage } from "~/src/presentation/components/custom/data-grid/data-grid-missing-page"
import { DataGridPagination } from "~/src/presentation/components/custom/data-grid/data-grid-pagination"
import { DataGridSelection } from "~/src/presentation/components/custom/data-grid/data-grid-selection"
import { DataGridTable } from "~/src/presentation/components/custom/data-grid/data-grid-table"
import { DataGridToolbar } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar"

interface DataGridProps<TData extends Table["row"]> extends Readonly<Table<TData>["options"]> {
  readonly isCompact?: boolean
}

export const DataGrid = <TData extends Table["row"]>(props: DataGridProps<TData>): JSX.Element => {
  const { isCompact = false } = props
  const [announcement, setAnnouncement] = useState("")
  const [width, setWidth] = useState(0)
  const table = useDataGrid({ announce: setAnnouncement, options: props, width })

  return (
    <table.AppTable>
      <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card" data-slot="data-grid">
        <DataGridMissingPage />
        {!isCompact && <DataGridToolbar />}
        <DataGridSelection />
        <DataGridTable onWidth={setWidth}>
          <DataGridEmpty />
        </DataGridTable>
        {(!isCompact || table.getPageCount() > 1) && <DataGridPagination />}
        <div aria-live="polite" className="sr-only">
          {announcement}
        </div>
      </div>
    </table.AppTable>
  )
}
