import type { ColumnFilter } from "@tanstack/react-table"

import { columnIdOf } from "~/src/integrations/tanstack-table/table.columns"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { dataGridPageSize } from "~/src/integrations/tanstack-table/table.preferences"
import type { Table } from "~/src/integrations/tanstack-table/table.types"
import { tableZodSchemas } from "~/src/integrations/tanstack-table/table.zod"

import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"

import { omit } from "~/src/lib/collections/omit"
import { omitEmpty } from "~/src/lib/collections/omit-empty"

const isFilterValue = ({
  filter,
  value,
}: {
  readonly filter: Table["filter"] | undefined
  readonly value: ColumnFilter["value"]
}): boolean => {
  if (!filter) {
    return false
  }

  if (filter.kind === TABLE.FILTER.DATE_RANGE) {
    return fieldsZodSchemas.dateRange.safeParse(value).success
  }

  if (filter.kind === TABLE.FILTER.NUMBER_RANGE) {
    return fieldsZodSchemas.numberRange.safeParse(value).success
  }

  if (filter.kind === TABLE.FILTER.TEXT) {
    return paginationZodSchemas.searchText.safeParse(value).success
  }

  const options = new Set(filter.options.map((option) => option.value))
  const values = tableZodSchemas.optionValues.safeParse(filter.kind === TABLE.FILTER.SELECT ? [value] : value)

  return values.success && values.data.every((option) => options.has(option))
}

const viewIn = ({ id, tables }: Table["address"]): Table["view"] => tableZodSchemas.view.safeParse(tables?.[id]).data ?? {}

export const knownView = <TData extends Table["row"]>({
  columns,
  ...address
}: Table["address"] & { readonly columns: readonly Table<TData>["columnDef"][] }) => {
  const { columnFilters = [], sorting = [], ...view } = viewIn(address)
  const filters = new Map(columns.map((column) => [columnIdOf(column), column.meta?.filter]))
  const sortable = new Set(columns.filter(({ enableSorting = true }) => enableSorting).map((column) => columnIdOf(column)))

  return {
    ...view,
    columnFilters: columnFilters.filter(({ id, value }) => isFilterValue({ filter: filters.get(id), value })),
    sorting: sorting.filter(({ id }) => sortable.has(id)),
  }
}

export const viewRequest = ({
  pageSize,
  view: { columnFilters = [], globalFilter = "", pagination, sorting = [] },
}: {
  readonly pageSize: number
  readonly view: Table["view"]
}): Table["request"] => ({
  filters: Object.fromEntries(columnFilters.map(({ id, value }) => [id, value])),
  pageIndex: 0,
  pageSize,
  ...pagination,
  sorting,
  ...(Boolean(globalFilter) && { search: globalFilter }),
})

export const addressRequest = (address: Table["address"]): Table["request"] =>
  viewRequest({ pageSize: dataGridPageSize(address.id), view: viewIn(address) })

export const viewSearch =
  ({ change, id }: { readonly change: Table["view"]; readonly id: string }) =>
  ({ tables = {}, ...search }: Pick<Table["address"], "tables">) => {
    const view = { ...omit({ keys: ["pagination"], object: viewIn({ id, tables }) }), ...change }

    return { ...search, ...omitEmpty({ tables: omitEmpty({ ...tables, [id]: omitEmpty(view) }) }) }
  }
