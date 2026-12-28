import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vite-plus/test"

import { fetchEveryPage } from "~/src/integrations/tanstack-table/table.pages"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

const REQUEST: Table["request"] = {
  filters: { status: "paid" },
  pageIndex: 0,
  pageSize: PAGINATION.PAGE_SIZE.DEFAULT,
  search: "ada",
  sorting: [],
}

const gridRow = (id: string): Table["row"] => ({ id })

const everyPageOf = async (pages: readonly Table<Table["row"]>["page"][]) => {
  const load = vi.fn<(request: Table["request"]) => Table<Table["row"]>["page"]>(
    ({ pageIndex }) => pages[pageIndex] ?? { rows: [], total: 0 },
  )
  const rows = await fetchEveryPage({
    query: (request) => ({ queryFn: () => load(request), queryKey: ["rows", request.pageIndex] }),
    queryClient: new QueryClient(),
    request: REQUEST,
  })

  return { requests: load.mock.calls.map(([request]) => request), rows }
}

describe(fetchEveryPage, () => {
  it("asks for the largest pages, with the filters and the search unchanged, until it has every row", async () => {
    const { requests, rows } = await everyPageOf([
      { rows: [gridRow("a"), gridRow("b")], total: 3 },
      { rows: [gridRow("c")], total: 3 },
    ])

    expect(rows).toStrictEqual([gridRow("a"), gridRow("b"), gridRow("c")])
    expect(requests).toStrictEqual([
      { ...REQUEST, pageSize: PAGINATION.PAGE_SIZE.MAX },
      { ...REQUEST, pageIndex: 1, pageSize: PAGINATION.PAGE_SIZE.MAX },
    ])
  })

  it("stops at an empty page, when rows were deleted while it was asking", async () => {
    const { requests, rows } = await everyPageOf([
      { rows: [gridRow("a")], total: 2 },
      { rows: [], total: 2 },
    ])

    expect(rows).toStrictEqual([gridRow("a")])
    expect(requests).toHaveLength(2)
  })
})
