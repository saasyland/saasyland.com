import {
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  constructFilterFn,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_arrHas,
  filterFn_equalsString,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
} from "@tanstack/react-table"

import type { Table } from "~/src/integrations/tanstack-table/table.types"

export const isNumberInRange = (
  value: unknown,
  { max = Number.POSITIVE_INFINITY, min = Number.NEGATIVE_INFINITY }: Table["numberRange"],
): boolean => typeof value === "number" && value >= min && value <= max

export const isDateInRange = (
  value: unknown,
  { from = Number.NEGATIVE_INFINITY, to = Number.POSITIVE_INFINITY }: Table["dateRange"],
): boolean => value instanceof Date && value.getTime() >= from && value.getTime() <= to

const filterFn_numberInRange = constructFilterFn({
  autoRemove: ({ max, min }: Table["numberRange"]) => !Number.isFinite(min) && !Number.isFinite(max),
  filter: isNumberInRange,
})

const filterFn_dateInRange = constructFilterFn({
  autoRemove: ({ from, to }: Table["dateRange"]) => !Number.isFinite(from) && !Number.isFinite(to),
  filter: isDateInRange,
})

const prerequisiteFeatures = { columnFilteringFeature, columnSizingFeature, rowPaginationFeature, rowSortingFeature }

export const dataGridFeatures = tableFeatures({
  ...prerequisiteFeatures,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnVisibilityFeature,
  filterFns: {
    arrHas: filterFn_arrHas,
    dateInRange: filterFn_dateInRange,
    equalsString: filterFn_equalsString,
    includesString: filterFn_includesString,
    numberInRange: filterFn_numberInRange,
  },
  filteredRowModel: createFilteredRowModel(),
  globalFilteringFeature,
  paginatedRowModel: createPaginatedRowModel(),
  rowSelectionFeature,
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic, datetime: sortFn_datetime, text: sortFn_text },
  sortedRowModel: createSortedRowModel(),
})
