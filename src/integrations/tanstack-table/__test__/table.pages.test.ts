import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vite-plus/test"

import { fetchEveryPage } from "~/src/integrations/tanstack-table/table.pages"
import type { DataGridPage, DataGridRequest, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"

const REQUEST: DataGridRequest = { filters: { status: "paid" }, pageIndex: 0, pageSize: DEFAULT_PAGE_SIZE, search: "ada", sorting: [] }

const gridRow = (id: string): DataGridRow => ({ id })

const everyPageOf = async (pages: readonly DataGridPage<DataGridRow>[]) => {
  const load = vi.fn<(request: DataGridRequest) => DataGridPage<DataGridRow>>(({ pageIndex }) => pages[pageIndex] ?? { rows: [], total: 0 })
  const rows = await fetchEveryPage({
    query: (request) => ({ queryFn: () => load(request), queryKey: ["rows", request.pageIndex] }),
    queryClient: new QueryClient(),
    request: REQUEST,
  })

  return { requests: load.mock.calls.map(([request]) => request), rows }
}

describe("fetchEveryPage", () => {
  it("asks for the largest pages, with the filters and the search unchanged, until it has every row", async () => {
    const { requests, rows } = await everyPageOf([
      { rows: [gridRow("a"), gridRow("b")], total: 3 },
      { rows: [gridRow("c")], total: 3 },
    ])

    expect(rows).toStrictEqual([gridRow("a"), gridRow("b"), gridRow("c")])
    expect(requests).toStrictEqual([
      { ...REQUEST, pageSize: MAX_PAGE_SIZE },
      { ...REQUEST, pageIndex: 1, pageSize: MAX_PAGE_SIZE },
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
