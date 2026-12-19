import { createTableHook } from "@tanstack/react-table"

import { dataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import { MAX_SORTED_COLUMNS } from "~/src/modules/_core/constants/pagination"

const DEFAULT_COLUMN = { maxSize: 640, minSize: 96, size: 176 }

export const { useAppTable, useTableContext } = createTableHook({
  autoResetPageIndex: false,
  columnResizeMode: "onChange",
  defaultColumn: DEFAULT_COLUMN,
  enableMultiSort: true,
  features: dataGridFeatures,
  globalFilterFn: "includesString",
  maxMultiSortColCount: MAX_SORTED_COLUMNS,
})
