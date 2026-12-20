import { useTableContext } from "~/src/integrations/tanstack-table/table.hook"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

export const useDataGridTable = () => {
  const table = useTableContext<DataGridRow>()
  const { meta } = table.options

  if (meta) {
    return { meta, table }
  }

  throw new Error("A data grid part reads its grid's meta, so it renders only inside DataGrid.")
}
