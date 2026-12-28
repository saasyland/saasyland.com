import { describe, expect, it } from "vite-plus/test"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"

describe("list pagination boundary", () => {
  it("defaults to a bounded first page", () => {
    expect(paginationZodSchemas.pagination.parse({})).toStrictEqual({ pageIndex: 0, pageSize: PAGINATION.PAGE_SIZE.DEFAULT })
  })

  it.each([
    { pageIndex: -1 },
    { pageIndex: 0.5 },
    { pageSize: 0 },
    { pageSize: PAGINATION.PAGE_SIZE.MAX + 1 },
    { pageSize: 1.5 },
    { pageSize: "10" },
  ])("rejects invalid pagination: %j", (input) => {
    expect(paginationZodSchemas.pagination.safeParse(input).success).toBe(false)
  })
})
