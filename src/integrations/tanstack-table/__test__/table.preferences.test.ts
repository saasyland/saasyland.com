import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { dataGridPageSize } from "~/src/integrations/tanstack-table/table.preferences"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

import { layoutCookie } from "~/src/lib/testing/lib/grid-layout"

const GRID = "loader"

const requestWith = (layout: Table["preferences"]): void => {
  const cookie = layoutCookie({ id: GRID, layout })
  vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/", { headers: { cookie } }))
}

describe("the page size a loader asks for", () => {
  it("is the one stored in the request's cookie", () => {
    requestWith({ pageSize: PAGINATION.PAGE_SIZE.MAX })

    expect(dataGridPageSize(GRID)).toBe(PAGINATION.PAGE_SIZE.MAX)
  })

  it("is the default one without the grid's cookie", () => {
    expect(dataGridPageSize(GRID)).toBe(PAGINATION.PAGE_SIZE.DEFAULT)
  })

  it("is the default one when the stored layout names none", () => {
    requestWith({ density: TABLE.DENSITY.COMPACT })

    expect(dataGridPageSize(GRID)).toBe(PAGINATION.PAGE_SIZE.DEFAULT)
  })
})
