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
import type * as zod from "zod"

import type {
  DATA_GRID_ALIGN,
  DATA_GRID_DENSITIES,
  DATA_GRID_FILTER,
  DATA_GRID_PIN,
} from "~/src/integrations/tanstack-table/table.constants"

import type { dateRangeField, numberRangeField } from "~/src/modules/_core/utils/zod-fields"

export type DataGridNumberRange = zod.infer<typeof numberRangeField>

export type DataGridDateRange = zod.infer<typeof dateRangeField>

export const isNumberInRange = (
  value: unknown,
  { max = Number.POSITIVE_INFINITY, min = Number.NEGATIVE_INFINITY }: DataGridNumberRange,
): boolean => typeof value === "number" && value >= min && value <= max

export const isDateInRange = (
  value: unknown,
  { from = Number.NEGATIVE_INFINITY, to = Number.POSITIVE_INFINITY }: DataGridDateRange,
): boolean => value instanceof Date && value.getTime() >= from && value.getTime() <= to

const filterFn_numberInRange = constructFilterFn({
  autoRemove: ({ max, min }: DataGridNumberRange) => !Number.isFinite(min) && !Number.isFinite(max),
  filter: isNumberInRange,
})

const filterFn_dateInRange = constructFilterFn({
  autoRemove: ({ from, to }: DataGridDateRange) => !Number.isFinite(from) && !Number.isFinite(to),
  filter: isDateInRange,
})

export const dataGridFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnVisibilityFeature,
  rowSortingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: {
    arrHas: filterFn_arrHas,
    dateInRange: filterFn_dateInRange,
    equalsString: filterFn_equalsString,
    includesString: filterFn_includesString,
    numberInRange: filterFn_numberInRange,
  },
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic, datetime: sortFn_datetime, text: sortFn_text },
})

export type DataGridFeatures = typeof dataGridFeatures

interface DataGridOption {
  readonly label: string
  readonly value: string
}

export type DataGridFilter =
  | { readonly kind: typeof DATA_GRID_FILTER.DATE_RANGE }
  | { readonly kind: typeof DATA_GRID_FILTER.MULTI_SELECT; readonly options: readonly DataGridOption[] }
  | { readonly kind: typeof DATA_GRID_FILTER.NUMBER_RANGE }
  | { readonly kind: typeof DATA_GRID_FILTER.SELECT; readonly options: readonly DataGridOption[] }
  | { readonly kind: typeof DATA_GRID_FILTER.TEXT }

export type DataGridDensity = (typeof DATA_GRID_DENSITIES)[number]

export type DataGridPin = (typeof DATA_GRID_PIN)[keyof typeof DATA_GRID_PIN]

export type DataGridAlign = (typeof DATA_GRID_ALIGN)[keyof typeof DATA_GRID_ALIGN]
