import { CalendarDate } from "@internationalized/date"
import { type ColumnFiltersState, createColumnHelper, useTable } from "@tanstack/react-table"
import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { dataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import {
  dateRangeOf,
  dayOf,
  dayRange,
  filterableColumns,
  numberRangeOf,
  textOf,
  valuesOf,
  withBound,
} from "~/src/integrations/tanstack-table/table.filters"
import type { Table } from "~/src/integrations/tanstack-table/table.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME } from "~/src/modules/_core/constants/time"

import { present } from "~/src/lib/testing/lib/present"

interface Order {
  readonly id: string
  readonly placed: Date
  readonly status: string
  readonly total: number
}

const STATUS_OPTIONS = [
  { label: "Paid", value: "paid" },
  { label: "Refunded", value: "refunded" },
]

const NO_ORDERS: Order[] = []

interface Measured {
  readonly id: string
  readonly value: Date | number | string | undefined
}

const helper = createColumnHelper<Table["features"], Order>()

const COLUMNS = helper.columns([
  helper.accessor("id", { header: "Order", meta: { filter: { kind: TABLE.FILTER.TEXT } } }),
  helper.accessor("status", { header: "Status", meta: { filter: { kind: TABLE.FILTER.MULTI_SELECT, options: STATUS_OPTIONS } } }),
  helper.accessor("total", { header: "Total", meta: { filter: { kind: TABLE.FILTER.NUMBER_RANGE } } }),
  helper.accessor("placed", { header: "Placed", meta: { filter: { kind: TABLE.FILTER.DATE_RANGE } } }),
  helper.display({ header: "Notes", id: "notes" }),
])

const measured = createColumnHelper<Table["features"], Measured>()

const FIRST_DAY = new CalendarDate(1970, 1, 1)

const SECOND_DAY = FIRST_DAY.add({ days: 1 })

const LAST_MOMENT = 1

const columnWith = ({ columnFilters, id }: { readonly columnFilters: ColumnFiltersState; readonly id: string }) => {
  const table = renderHook(() => useTable({ columns: COLUMNS, data: NO_ORDERS, features: dataGridFeatures, state: { columnFilters } }))
    .result.current

  return present(table.getAllLeafColumns().find((column) => column.id === id))
}

const keptValues = ({
  filterFn,
  range,
  values,
}: {
  readonly filterFn: "dateInRange" | "numberInRange"
  readonly range: Table["dateRange"] | Table["numberRange"]
  readonly values: readonly Measured["value"][]
}) => {
  const columns = measured.columns([measured.accessor("value", { filterFn })])
  const data = values.map((value, index) => ({ id: String(index), value }))
  const state = { columnFilters: [{ id: "value", value: range }] }
  const table = renderHook(() => useTable({ columns, data, features: dataGridFeatures, state })).result.current

  return table.getRowModel().rows.map(({ original }) => original.value)
}

describe("data grid range filters", () => {
  it.each([
    { kept: [10], range: { max: 10, min: 10 } },
    { kept: [10, 11], range: { min: 10 } },
    { kept: [9, 10], range: { max: 10 } },
  ])("keeps the numbers inside $range, the bounds included, and nothing that is not a number", ({ kept, range }) => {
    expect(keptValues({ filterFn: "numberInRange", range, values: [9, 10, 11, "10"] })).toStrictEqual(kept)
  })

  it.each([
    { kept: [1], range: { from: 1, to: 1 } },
    { kept: [1, 2], range: { from: 1 } },
    { kept: [0, 1], range: { to: 1 } },
  ])("keeps the dates inside $range, the bounds included, and nothing that is not a date", ({ kept, range }) => {
    const values = [new Date(0), new Date(1), new Date(2), 1]

    expect(keptValues({ filterFn: "dateInRange", range, values })).toStrictEqual(kept.map((moment) => new Date(moment)))
  })
})

describe("data grid filter values", () => {
  it("reads a text filter, and an empty text when the column has none", () => {
    const filtered = columnWith({ columnFilters: [{ id: "id", value: "A-1" }], id: "id" })
    const unfiltered = columnWith({ columnFilters: [], id: "id" })

    expect(textOf(filtered)).toBe("A-1")
    expect(textOf(unfiltered)).toBe("")
  })

  it("reads the chosen options from a list, from a single choice, and none from anything else", () => {
    const many = columnWith({ columnFilters: [{ id: "status", value: ["paid", "refunded"] }], id: "status" })
    const one = columnWith({ columnFilters: [{ id: "status", value: "paid" }], id: "status" })
    const other = columnWith({ columnFilters: [{ id: "status", value: { max: 1 } }], id: "status" })

    expect(valuesOf(many)).toStrictEqual(["paid", "refunded"])
    expect(valuesOf(one)).toStrictEqual(["paid"])
    expect(valuesOf(other)).toStrictEqual([])
  })

  it("reads a number range and a date range, and an open range when the value is not one", () => {
    const total = columnWith({ columnFilters: [{ id: "total", value: { min: 10 } }], id: "total" })
    const placed = columnWith({ columnFilters: [{ id: "placed", value: { from: 0, to: TIME.MILLISECONDS_PER_DAY } }], id: "placed" })
    const unreadable = columnWith({ columnFilters: [{ id: "placed", value: "yesterday" }], id: "placed" })

    expect(numberRangeOf(total)).toStrictEqual({ min: 10 })
    expect(dateRangeOf(placed)).toStrictEqual({ from: 0, to: TIME.MILLISECONDS_PER_DAY })
    expect(numberRangeOf(unreadable)).toStrictEqual({})
    expect(dateRangeOf(unreadable)).toStrictEqual({})
  })

  it("drops a bound that is cleared or not a number and keeps the other", () => {
    expect(withBound({ bound: "max", range: { min: 1 }, value: 9 })).toStrictEqual({ max: 9, min: 1 })
    expect(withBound({ bound: "min", range: { max: 9, min: 1 }, value: Number.NaN })).toStrictEqual({ max: 9 })
  })
})

describe("data grid date ranges", () => {
  it("names the calendar day a moment falls on in a time zone", () => {
    expect(dayOf({ moment: TIME.MILLISECONDS_PER_DAY, timeZone: I18N.DEFAULT_TIMEZONE })).toStrictEqual(SECOND_DAY)
  })

  it("covers whole days, from the first moment of the first day to the last moment of the last", () => {
    expect(dayRange({ end: SECOND_DAY, start: FIRST_DAY, timeZone: I18N.DEFAULT_TIMEZONE })).toStrictEqual({
      from: 0,
      to: TIME.MILLISECONDS_PER_DAY + TIME.MILLISECONDS_PER_DAY - LAST_MOMENT,
    })
  })
})

describe("data grid filterable columns", () => {
  it("lists only the columns whose meta names a filter, with that filter", () => {
    const table = renderHook(() => useTable({ columns: COLUMNS, data: NO_ORDERS, features: dataGridFeatures, state: {} })).result.current

    expect(filterableColumns(table.getAllLeafColumns()).map(({ column, filter }) => [column.id, filter.kind])).toStrictEqual([
      ["id", TABLE.FILTER.TEXT],
      ["status", TABLE.FILTER.MULTI_SELECT],
      ["total", TABLE.FILTER.NUMBER_RANGE],
      ["placed", TABLE.FILTER.DATE_RANGE],
    ])
  })
})
