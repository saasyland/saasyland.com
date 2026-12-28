import { createColumnHelper } from "@tanstack/react-table"
import { describe, expect, it } from "vite-plus/test"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"
import { addressRequest, knownView, viewSearch } from "~/src/integrations/tanstack-table/table.view"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

const { DEFAULT, LARGE } = PAGINATION.PAGE_SIZE

const TEAMS = [
  { label: "Compilers", value: "compilers" },
  { label: "Kernels", value: "kernels" },
]

const helper = createColumnHelper<Table["features"], { readonly id: string }>()

const COLUMNS = helper.columns([
  helper.display({ header: "Name", id: "name", meta: { filter: { kind: TABLE.FILTER.TEXT } } }),
  helper.display({ header: "Team", id: "team", meta: { filter: { kind: TABLE.FILTER.SELECT, options: TEAMS } } }),
  helper.display({ header: "Teams", id: "teams", meta: { filter: { kind: TABLE.FILTER.MULTI_SELECT, options: TEAMS } } }),
  helper.display({ header: "Age", id: "age", meta: { filter: { kind: TABLE.FILTER.NUMBER_RANGE } } }),
  helper.display({ header: "Joined", id: "joined", meta: { filter: { kind: TABLE.FILTER.DATE_RANGE } } }),
  helper.display({ enableSorting: false, header: "Actions", id: "actions" }),
])

const shown = (people: NonNullable<Table["address"]["tables"]>[string]) => knownView({ columns: COLUMNS, id: "people", tables: { people } })

describe(knownView, () => {
  it.each([
    { id: "name", value: "ada" },
    { id: "team", value: "kernels" },
    { id: "teams", value: ["compilers", "kernels"] },
    { id: "age", value: { min: 30 } },
    { id: "joined", value: { from: 0, to: 1 } },
  ])("keeps the filter that the column $id offers", (columnFilter) => {
    const view = { columnFilters: [columnFilter], globalFilter: "ada", sorting: [{ desc: true, id: columnFilter.id }] }

    expect(shown(view)).toStrictEqual(view)
  })

  it.each([
    { id: "password", value: "ada" },
    { id: "actions", value: "ada" },
    { id: "name", value: ["ada"] },
    { id: "team", value: "sales" },
    { id: "team", value: ["kernels"] },
    { id: "teams", value: "kernels" },
    { id: "teams", value: ["kernels", "sales"] },
    { id: "age", value: "30" },
    { id: "joined", value: { from: "yesterday" } },
  ])("leaves out the filter $value, which the column $id does not offer", (columnFilter) => {
    expect(shown({ columnFilters: [columnFilter] })).toStrictEqual({ columnFilters: [], sorting: [] })
  })

  it("leaves out a sorting by a column that is not there or does not sort", () => {
    const sorting = [
      { desc: true, id: "password" },
      { desc: true, id: "actions" },
    ]

    expect(shown({ sorting })).toStrictEqual({ columnFilters: [], sorting: [] })
  })
})

describe(addressRequest, () => {
  it.each([{}, { tables: {} }, { tables: { people: { pagination: "second", sorting: "name" } } }])(
    "asks for the standard view when the address says %o",
    ({ tables }) => {
      expect(addressRequest({ id: "people", tables })).toStrictEqual({ filters: {}, pageIndex: 0, pageSize: DEFAULT, sorting: [] })
    },
  )

  it("asks for the page, the size, the filters, the search and the sorting of the address", () => {
    const sorting = [{ desc: true, id: "name" }]
    const people = {
      columnFilters: [{ id: "team", value: "kernels" }],
      globalFilter: "ada",
      pagination: { pageIndex: 2, pageSize: LARGE },
      sorting,
    }

    expect(addressRequest({ id: "people", tables: { people } })).toStrictEqual({
      filters: { team: "kernels" },
      pageIndex: 2,
      pageSize: LARGE,
      search: "ada",
      sorting,
    })
  })
})

describe(viewSearch, () => {
  const pagination = { pageIndex: 1, pageSize: DEFAULT }

  it("changes the view of one table and leaves the other tables and parameters alone", () => {
    const search = { range: "30d", tables: { people: { globalFilter: "ada" }, teams: { globalFilter: "kernels" } } }

    expect(viewSearch({ change: { pagination }, id: "people" })(search)).toStrictEqual({
      range: "30d",
      tables: { people: { globalFilter: "ada", pagination }, teams: { globalFilter: "kernels" } },
    })
  })

  it("opens the first page of a table whose filters, search or sorting change", () => {
    const search = { tables: { people: { globalFilter: "ada", pagination } } }

    expect(viewSearch({ change: { globalFilter: "grace" }, id: "people" })(search)).toStrictEqual({
      tables: { people: { globalFilter: "grace" } },
    })
  })

  it("leaves the standard view out", () => {
    const search = { tables: { people: { pagination, sorting: [{ desc: true, id: "name" }] } } }

    expect(viewSearch({ change: { sorting: [] }, id: "people" })(search)).toStrictEqual({})
    expect(viewSearch({ change: {}, id: "people" })({})).toStrictEqual({})
  })
})
