import type { JSX, PropsWithChildren } from "react"

import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { useAppTable } from "~/src/integrations/tanstack-table/table.hook"
import type { DataGridColumn, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridTable } from "~/src/hooks/use-data-grid-table"

const NO_COLUMNS: DataGridColumn<DataGridRow>[] = []

const NO_ROWS: DataGridRow[] = []

const TableWithoutMeta = ({ children }: PropsWithChildren): JSX.Element => {
  const table = useAppTable({ columns: NO_COLUMNS, data: NO_ROWS, getRowId: (row) => row.id })

  return <table.AppTable>{children}</table.AppTable>
}

describe("useDataGridTable", () => {
  it("refuses a table that DataGrid did not build, because only DataGrid gives the table the grid's meta", () => {
    expect(() => renderHook(() => useDataGridTable(), { wrapper: TableWithoutMeta })).toThrow(
      "A data grid part reads its grid's meta, so it renders only inside DataGrid.",
    )
  })
})
