import * as zod from "zod"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"

const columnIds = zod.array(zod.string())

const optionValues = zod.array(zod.string())

const preferences = zod.object({
  columnOrder: columnIds.optional(),
  columnPinning: zod.object({ [TABLE.PIN.END]: columnIds, [TABLE.PIN.START]: columnIds }).optional(),
  columnSizing: zod.record(zod.string(), zod.number().positive()).optional(),
  columnVisibility: zod.record(zod.string(), zod.boolean()).optional(),
  density: zod.enum(TABLE.DENSITIES).optional(),
  pageSize: zod.literal(PAGINATION.PAGE_SIZES).optional(),
})

const textValue = zod.string()

const columnFilter = zod.object({ id: zod.string(), value: zod.unknown() })

const view = zod
  .object({
    columnFilters: zod.array(columnFilter),
    globalFilter: paginationZodSchemas.searchText,
    pagination: paginationZodSchemas.pagination.extend({ pageSize: zod.literal<readonly number[]>(PAGINATION.PAGE_SIZES) }),
    sorting: paginationZodSchemas.sortingBy(zod.string()),
  })
  .partial()

export const tableZodSchemas = {
  optionValues,
  preferences,
  textValue,
  view,
}
