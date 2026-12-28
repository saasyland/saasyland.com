import { createColumnHelper } from "@tanstack/react-table"
import { describe, expect, it } from "vite-plus/test"

import {
  columnIdOf,
  defaultPinning,
  defaultVisibility,
  isDataColumn,
  moveColumn,
  narrowGridVisibility,
  withFixedColumnsPinned,
} from "~/src/integrations/tanstack-table/table.columns"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

const helper = createColumnHelper<
  Table["features"],
  {
    readonly address: { readonly city: string }
    readonly id: string
    readonly name: string
  }
>()

const COLUMNS = helper.columns([
  helper.accessor("name", { header: "Name", meta: { pinned: TABLE.PIN.START } }),
  helper.accessor("address.city", { header: "City", meta: { hidden: true } }),
  helper.accessor("id", { header: "ID", id: "identifier", meta: { pinned: TABLE.PIN.END } }),
  helper.display({ header: "Notes" }),
  helper.display({ header: () => "Actions", id: "actions" }),
])

describe("data grid columns", () => {
  it("names a column the way TanStack Table does", () => {
    expect(COLUMNS.map((column) => columnIdOf(column))).toStrictEqual(["name", "address_city", "identifier", "Notes", "actions"])
  })

  it("hides and pins the columns their meta asks for", () => {
    expect(defaultVisibility(COLUMNS)).toStrictEqual({ address_city: false })
    expect(defaultPinning(COLUMNS)).toStrictEqual({ end: ["identifier"], start: ["name"] })
  })

  it("hides a column on a grid narrower than its minimum width, once the grid has been measured", () => {
    const columns = helper.columns([
      helper.accessor("name", { header: "Name" }),
      helper.accessor("id", { header: "ID", meta: { minGridWidth: 600 } }),
    ])

    expect(narrowGridVisibility({ columns, width: 0 })).toStrictEqual({})
    expect(narrowGridVisibility({ columns, width: 599 })).toStrictEqual({ id: false })
    expect(narrowGridVisibility({ columns, width: 600 })).toStrictEqual({})
  })

  it("keeps the selection and handle columns first and the actions column last among the pinned columns, and only when the grid has them", () => {
    const pinning = {
      end: [TABLE.SELECT_COLUMN_ID, TABLE.ACTIONS_COLUMN_ID, "identifier"],
      start: ["name", TABLE.ACTIONS_COLUMN_ID, TABLE.REORDER_COLUMN_ID, TABLE.SELECT_COLUMN_ID],
    }

    expect(withFixedColumnsPinned({ fixedColumns: { actions: true, reorderable: true, selectable: true }, pinning })).toStrictEqual({
      end: ["identifier", TABLE.ACTIONS_COLUMN_ID],
      start: [TABLE.SELECT_COLUMN_ID, TABLE.REORDER_COLUMN_ID, "name"],
    })
    expect(withFixedColumnsPinned({ fixedColumns: TABLE.NO_FIXED_COLUMNS, pinning })).toStrictEqual({
      end: ["identifier"],
      start: ["name"],
    })
  })

  it("tells the columns that hold data from the selection, handle and actions columns", () => {
    expect([TABLE.SELECT_COLUMN_ID, TABLE.REORDER_COLUMN_ID, TABLE.ACTIONS_COLUMN_ID, "name"].map((id) => isDataColumn(id))).toStrictEqual([
      false,
      false,
      false,
      true,
    ])
  })

  it("moves a column onto another one's place from either side", () => {
    const order = ["a", "b", "c", "d"]

    expect(moveColumn({ columnId: "a", order, targetId: "c" })).toStrictEqual(["b", "c", "a", "d"])
    expect(moveColumn({ columnId: "d", order, targetId: "b" })).toStrictEqual(["a", "d", "b", "c"])
    expect(moveColumn({ columnId: "b", order, targetId: "c" })).toStrictEqual(["a", "c", "b", "d"])
  })
})
