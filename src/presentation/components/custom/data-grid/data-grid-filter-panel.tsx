import { type JSX, useState } from "react"

import { filterableColumns } from "~/src/integrations/tanstack-table/table.filters"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

import { DataGridFilterColumnChooser } from "~/src/presentation/components/custom/data-grid/data-grid-filter-column-chooser"
import { DataGridFilterEditor } from "~/src/presentation/components/custom/data-grid/data-grid-filter-editor"

const NO_COLUMN = ""

export const DataGridFilterPanel = (): JSX.Element => {
  const { table } = useDataGridTable()
  const [columnId, setColumnId] = useState(NO_COLUMN)
  const filterable = filterableColumns(table.getAllLeafColumns())
  const editing = filterable.find(({ column }) => column.id === columnId)

  if (editing) {
    return (
      <DataGridFilterEditor
        column={editing.column}
        filter={editing.filter}
        onBack={() => {
          setColumnId(NO_COLUMN)
        }}
      />
    )
  }

  return <DataGridFilterColumnChooser filterable={filterable} onChoose={setColumnId} />
}
