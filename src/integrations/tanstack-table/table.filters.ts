import { type CalendarDate, type DateValue, fromDate, toCalendarDate } from "@internationalized/date"

import type { Table } from "~/src/integrations/tanstack-table/table.types"
import { tableZodSchemas } from "~/src/integrations/tanstack-table/table.zod"

import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

export const textOf = <TData extends Table["row"]>(column: Table<TData>["column"]): string => {
  const parsed = tableZodSchemas.textValue.safeParse(column.getFilterValue())

  return parsed.success ? parsed.data : ""
}

export const valuesOf = <TData extends Table["row"]>(column: Table<TData>["column"]): string[] => {
  const value = column.getFilterValue()
  const parsed = tableZodSchemas.optionValues.safeParse(value)

  if (parsed.success) {
    return parsed.data
  }

  const text = tableZodSchemas.textValue.safeParse(value)

  return text.success ? [text.data] : []
}

export const numberRangeOf = <TData extends Table["row"]>(column: Table<TData>["column"]): Table["numberRange"] => {
  const parsed = fieldsZodSchemas.numberRange.safeParse(column.getFilterValue())

  return parsed.success ? parsed.data : {}
}

export const dateRangeOf = <TData extends Table["row"]>(column: Table<TData>["column"]): Table["dateRange"] => {
  const parsed = fieldsZodSchemas.dateRange.safeParse(column.getFilterValue())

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
}): Table["dateRange"] => ({
  from: toCalendarDate(start).toDate(timeZone).getTime(),
  to: toCalendarDate(end).add({ days: 1 }).toDate(timeZone).getTime() - 1,
})

const isBound = (value: number | undefined): value is number => Number.isFinite(value)

export const withBound = ({
  bound,
  range,
  value,
}: {
  readonly bound: keyof Table["numberRange"]
  readonly range: Table["numberRange"]
  readonly value: number
}): Table["numberRange"] => {
  const next = { ...range, [bound]: value }
  const { max, min } = next

  return { ...(isBound(max) && { max }), ...(isBound(min) && { min }) }
}

export const filterableColumns = <TData extends Table["row"]>(
  columns: readonly Table<TData>["column"][],
): Table<TData>["filterableColumn"][] =>
  columns.flatMap((column) => {
    const filter = column.columnDef.meta?.filter

    return filter ? [{ column, filter }] : []
  })
