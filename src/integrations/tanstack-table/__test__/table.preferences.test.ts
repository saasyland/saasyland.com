import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { DATA_GRID_DENSITY } from "~/src/integrations/tanstack-table/table.constants"
import { type DataGridPreferences, dataGridPageSize } from "~/src/integrations/tanstack-table/table.preferences"

import { DATA_GRID_COOKIE } from "~/src/modules/_core/constants/data-grid"
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"

const GRID = "loader"

const requestWith = (preferences: DataGridPreferences): void => {
  const cookie = `${DATA_GRID_COOKIE.PREFIX}${GRID}=${encodeURIComponent(JSON.stringify(preferences))}`
  vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/", { headers: { cookie } }))
}

describe("the page size a loader asks for", () => {
  it("is the one stored in the request's cookie", () => {
    requestWith({ pageSize: MAX_PAGE_SIZE })

    expect(dataGridPageSize(GRID)).toBe(MAX_PAGE_SIZE)
  })

  it("is the default one without the grid's cookie", () => {
    expect(dataGridPageSize(GRID)).toBe(DEFAULT_PAGE_SIZE)
  })

  it("is the default one when the stored layout names none", () => {
    requestWith({ density: DATA_GRID_DENSITY.COMPACT })

    expect(dataGridPageSize(GRID)).toBe(DEFAULT_PAGE_SIZE)
  })
})
