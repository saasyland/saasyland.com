import { type JSX, useState } from "react"

import type { DataGridOptions, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { useDataGrid } from "~/src/hooks/use-data-grid"

import { DataGridEmpty } from "~/src/presentation/components/custom/data-grid/data-grid-empty"
import { DataGridPagination } from "~/src/presentation/components/custom/data-grid/data-grid-pagination"
import { DataGridSelection } from "~/src/presentation/components/custom/data-grid/data-grid-selection"
import { DataGridTable } from "~/src/presentation/components/custom/data-grid/data-grid-table"
import { DataGridToolbar } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar"

export interface DataGridProps<TData extends DataGridRow> extends DataGridOptions<TData> {
  readonly isCompact?: boolean
}

export const DataGrid = <TData extends DataGridRow>(props: DataGridProps<TData>): JSX.Element => {
  const { isCompact = false } = props
  const [announcement, setAnnouncement] = useState("")
  const [width, setWidth] = useState(0)
  const table = useDataGrid({ announce: setAnnouncement, options: props, width })

  return (
    <table.AppTable>
      <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card" data-slot="data-grid">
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
