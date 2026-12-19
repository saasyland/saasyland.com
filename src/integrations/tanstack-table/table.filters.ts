import { type CalendarDate, type DateValue, fromDate, toCalendarDate } from "@internationalized/date"
import type { Column, Table } from "@tanstack/react-table"
import * as zod from "zod"

import type {
  DataGridDateRange,
  DataGridFeatures,
  DataGridFilter,
  DataGridNumberRange,
} from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { dateRangeField, numberRangeField } from "~/src/modules/_core/utils/zod-fields"

export type DataGridFilterColumn<TData extends DataGridRow> = Column<DataGridFeatures, TData>

export type DataGridOptionsFilter = Extract<DataGridFilter, { readonly options: unknown }>

export interface DataGridFilterableColumn<TData extends DataGridRow> {
  readonly column: DataGridFilterColumn<TData>
  readonly filter: DataGridFilter
}

const LAST_MOMENT_OF_DAY_MS = 1

const textValue = zod.string()

const optionValues = zod.array(zod.string())

export const textOf = <TData extends DataGridRow>(column: DataGridFilterColumn<TData>): string => {
  const parsed = textValue.safeParse(column.getFilterValue())

  return parsed.success ? parsed.data : ""
}

export const valuesOf = <TData extends DataGridRow>(column: DataGridFilterColumn<TData>): string[] => {
  const value = column.getFilterValue()
  const parsed = optionValues.safeParse(value)

  if (parsed.success) {
    return parsed.data
  }

  const text = textValue.safeParse(value)

  return text.success ? [text.data] : []
}

export const numberRangeOf = <TData extends DataGridRow>(column: DataGridFilterColumn<TData>): DataGridNumberRange => {
  const parsed = numberRangeField.safeParse(column.getFilterValue())

  return parsed.success ? parsed.data : {}
}

export const dateRangeOf = <TData extends DataGridRow>(column: DataGridFilterColumn<TData>): DataGridDateRange => {
  const parsed = dateRangeField.safeParse(column.getFilterValue())

  return parsed.success ? parsed.data : {}
}

export const dayOf = ({ moment, timeZone }: { readonly moment: number; readonly timeZone: string }): CalendarDate =>
  toCalendarDate(fromDate(new Date(moment), timeZone))

export const dayRange = ({
  end,
  start,
  timeZone,
}: {
  readonly end: DateValue
  readonly start: DateValue
  readonly timeZone: string
}): DataGridDateRange => ({
  from: toCalendarDate(start).toDate(timeZone).getTime(),
  to: toCalendarDate(end).add({ days: 1 }).toDate(timeZone).getTime() - LAST_MOMENT_OF_DAY_MS,
})

const isBound = (value: number | undefined): value is number => value !== undefined && !Number.isNaN(value)

export const withBound = ({
  bound,
  range,
  value,
}: {
  readonly bound: keyof DataGridNumberRange
  readonly range: DataGridNumberRange
  readonly value: number
}): DataGridNumberRange => {
  const next = { ...range, [bound]: value }
  const { max, min } = next

  return { ...(isBound(max) && { max }), ...(isBound(min) && { min }) }
}

export const filterableColumns = <TData extends DataGridRow>(table: Table<DataGridFeatures, TData>): DataGridFilterableColumn<TData>[] =>
  table.getAllLeafColumns().flatMap((column) => {
    const filter = column.columnDef.meta?.filter

    return filter === undefined ? [] : [{ column, filter }]
  })
