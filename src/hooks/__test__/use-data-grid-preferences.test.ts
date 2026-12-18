import { createElement } from "react"
import { renderToString } from "react-dom/server"

import { getRequest } from "@tanstack/react-start/server"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { DATA_GRID_DENSITY } from "~/src/integrations/tanstack-table/table.features"

import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"

import { type DataGridPreferences, dataGridPageSize, useDataGridPreferences } from "~/src/hooks/use-data-grid-preferences"

import { DATA_GRID_COOKIE } from "~/src/presentation/theme/data-grid"

const GRID = "server"

const rendered = vi.fn<(preferences: DataGridPreferences) => void>()

const Probe = (): null => {
  rendered(useDataGridPreferences(GRID).preferences)

  return null
}

const requestWith = (value: string): void => {
  vi.mocked(getRequest).mockReturnValue(
    new Request("http://127.0.0.1:3000/", {
      headers: { cookie: `other=1; ${DATA_GRID_COOKIE.PREFIX}${GRID}=${encodeURIComponent(value)}` },
    }),
  )
}

describe("data grid preferences on the server", () => {
  beforeEach(() => {
    rendered.mockClear()
  })

  it("renders the layout stored in the request's cookie, so hydration starts from the same layout", () => {
    const stored = { density: DATA_GRID_DENSITY.COMPACT, pageSize: MAX_PAGE_SIZE }
    requestWith(JSON.stringify(stored))
    renderToString(createElement(Probe))

    expect(rendered).toHaveBeenCalledExactlyOnceWith(stored)
    expect(dataGridPageSize(GRID)).toBe(MAX_PAGE_SIZE)
  })

  it("renders the default layout and page size without the grid's cookie", () => {
    renderToString(createElement(Probe))

    expect(rendered).toHaveBeenCalledExactlyOnceWith({})
    expect(dataGridPageSize(GRID)).toBe(DEFAULT_PAGE_SIZE)
  })

  it("falls back to the default page size when the stored layout names none", () => {
    requestWith(JSON.stringify({ density: DATA_GRID_DENSITY.COMPACT }))

    expect(dataGridPageSize(GRID)).toBe(DEFAULT_PAGE_SIZE)
  })
})
