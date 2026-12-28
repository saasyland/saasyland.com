import { createTableHook } from "@tanstack/react-table"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { dataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

export const { useAppTable, useTableContext } = createTableHook({
  autoResetPageIndex: false,
  columnResizeMode: "onChange",
  defaultColumn: TABLE.DEFAULT_COLUMN,
  enableMultiSort: true,
  features: dataGridFeatures,
  globalFilterFn: "includesString",
  maxMultiSortColCount: PAGINATION.MAX_SORTED_COLUMNS,
})
