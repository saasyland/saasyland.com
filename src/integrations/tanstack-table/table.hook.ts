import { createTableHook } from "@tanstack/react-table"

import { DEFAULT_COLUMN } from "~/src/integrations/tanstack-table/table.constants"
import { dataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import { MAX_SORTED_COLUMNS } from "~/src/modules/_core/constants/pagination"

export const { useAppTable, useTableContext } = createTableHook({
  autoResetPageIndex: false,
  columnResizeMode: "onChange",
  defaultColumn: DEFAULT_COLUMN,
  enableMultiSort: true,
  features: dataGridFeatures,
  globalFilterFn: "includesString",
  maxMultiSortColCount: MAX_SORTED_COLUMNS,
})
