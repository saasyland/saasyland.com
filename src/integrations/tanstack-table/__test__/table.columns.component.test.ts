import { type TableState, createColumnHelper, useTable } from "@tanstack/react-table"
import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { columnRegion, csvOfRows, pinningOf } from "~/src/integrations/tanstack-table/table.columns"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { csvOf } from "~/src/integrations/tanstack-table/table.csv"
import { dataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { present } from "~/src/lib/testing/lib/present"

interface Person {
  readonly address: { readonly city: string }
  readonly id: string
  readonly name: string
}

const helper = createColumnHelper<Table["features"], Person>()

const COLUMNS = helper.columns([
  helper.accessor("name", { header: "Name" }),
  helper.accessor("address.city", { header: "City" }),
  helper.accessor("id", { header: "ID", id: "identifier" }),
  helper.display({ header: "Notes" }),
  helper.display({ header: () => "Actions", id: TABLE.ACTIONS_COLUMN_ID }),
])

const PEOPLE: Person[] = [{ address: { city: "London" }, id: "1", name: "Ada" }]

const PINNING = { end: ["identifier", TABLE.ACTIONS_COLUMN_ID], start: ["name", "address_city"] }

const tableWith = (state: Partial<TableState<Table["features"]>>) =>
  renderHook(() => useTable({ columns: COLUMNS, data: PEOPLE, features: dataGridFeatures, state })).result.current

describe("data grid columns in a table", () => {
  it("sticks a pinned column to its side and marks the column at the edge of each pinned side", () => {
    const table = tableWith({ columnPinning: PINNING })
    const name = present(table.getColumn("name"))
    const city = present(table.getColumn("address_city"))
    const identifier = present(table.getColumn("identifier"))
    const notes = present(table.getColumn("Notes"))

    expect(pinningOf(name)).toStrictEqual({
      className: "inset-s-(--grid-pin-inset) sticky",
      isPinned: true,
      style: { "--grid-pin-inset": "0px" },
    })
    expect(pinningOf(city)).toStrictEqual({
      className: "grid-start-edge border-r border-r-border inset-s-(--grid-pin-inset) sticky",
      isPinned: true,
      style: { "--grid-pin-inset": `${name.getSize()}px` },
    })
    expect(pinningOf(identifier).className).toBe("grid-end-edge border-l border-l-border inset-e-(--grid-pin-inset) sticky")
    expect(pinningOf(notes)).toStrictEqual({ className: "", isPinned: false, style: {} })
  })

  it("moves a column among the data columns of its own side", () => {
    const table = tableWith({ columnPinning: PINNING })
    const regionOf = (id: string): string[] => {
      const column = present(table.getColumn(id))

      return columnRegion({ column, table }).map(({ id: regionId }) => regionId)
    }

    expect(regionOf("name")).toStrictEqual(["name", "address_city"])
    expect(regionOf("identifier")).toStrictEqual(["identifier"])
    expect(regionOf("Notes")).toStrictEqual(["Notes"])
  })

  it("exports the visible data columns of the rows it is given, under their labels", () => {
    const table = tableWith({ columnVisibility: { address_city: false } })

    expect(csvOfRows({ rows: PEOPLE, table })).toBe(
      csvOf([
        ["Name", "ID", "Notes"],
        ["Ada", "1", ""],
      ]),
    )
  })
})
