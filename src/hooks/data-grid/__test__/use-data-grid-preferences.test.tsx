import { createElement } from "react"
import { renderToString } from "react-dom/server"

import { getRequest } from "@tanstack/react-start/server"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

import { useDataGridPreferences } from "~/src/hooks/data-grid/use-data-grid-preferences"

import { layoutCookie } from "~/src/lib/testing/lib/grid-layout"

const GRID = "server"

const rendered = vi.fn<(preferences: Table["preferences"]) => void>()

const Probe = (): null => {
  rendered(useDataGridPreferences(GRID).preferences)

  return null
}

const requestWith = (layout: Table["preferences"]): void => {
  vi.mocked(getRequest).mockReturnValue(
    new Request("http://127.0.0.1:3000/", {
      headers: { cookie: `other=1; ${layoutCookie({ id: GRID, layout })}` },
    }),
  )
}

describe("data grid preferences on the server", () => {
  beforeEach(() => {
    rendered.mockClear()
  })

  it("renders the layout stored in the request's cookie, so hydration starts from the same layout", () => {
    const stored = { density: TABLE.DENSITY.COMPACT, pageSize: PAGINATION.PAGE_SIZE.MAX }
    requestWith(stored)
    renderToString(createElement(Probe))

    expect(rendered).toHaveBeenCalledExactlyOnceWith(stored)
  })

  it("renders the default layout without the grid's cookie", () => {
    renderToString(createElement(Probe))

    expect(rendered).toHaveBeenCalledExactlyOnceWith({})
  })
})
