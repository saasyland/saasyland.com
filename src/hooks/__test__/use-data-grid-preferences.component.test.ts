import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { DATA_GRID_DENSITY } from "~/src/integrations/tanstack-table/table.features"

import { DATA_GRID_COOKIE } from "~/src/modules/_core/constants/data-grid"

import { useDataGridPreferences } from "~/src/hooks/use-data-grid-preferences"

import { readCookie } from "~/src/lib/cookie"

const cookieOf = (id: string): string | undefined => readCookie({ header: document.cookie, name: `${DATA_GRID_COOKIE.PREFIX}${id}` })

const savedPreferences = (id: string): unknown => JSON.parse(present(cookieOf(id)))

const storeCookie = ({ id, value }: { readonly id: string; readonly value: string }): void => {
  document.cookie = `${DATA_GRID_COOKIE.PREFIX}${id}=${encodeURIComponent(value)}; Path=/`
}

const COLUMN_ORDER_ONLY = encodeURIComponent(JSON.stringify({ columnOrder: [""] })).length

const columnOrderOfLength = (length: number): { readonly columnOrder: string[] } => ({
  columnOrder: ["a".repeat(length - COLUMN_ORDER_ONLY)],
})

afterEach(() => {
  for (const entry of document.cookie.split(";")) {
    const [name = ""] = entry.split("=")
    document.cookie = `${name.trim()}=; Max-Age=0; Path=/`
  }

  vi.restoreAllMocks()
})

describe("data grid preferences in the browser", () => {
  it("reads the layout a grid saved earlier in this browser's cookie", () => {
    storeCookie({ id: "saved", value: JSON.stringify({ density: DATA_GRID_DENSITY.COMPACT, pageSize: 25 }) })

    const { result } = renderHook(() => useDataGridPreferences("saved"))

    expect(result.current.preferences).toStrictEqual({ density: DATA_GRID_DENSITY.COMPACT, pageSize: 25 })
  })

  it("starts from nothing when the saved layout is not JSON or not a layout", () => {
    storeCookie({ id: "broken", value: "{" })
    storeCookie({ id: "foreign", value: JSON.stringify({ pageSize: 7 }) })

    expect(renderHook(() => useDataGridPreferences("broken")).result.current.preferences).toStrictEqual({})
    expect(renderHook(() => useDataGridPreferences("foreign")).result.current.preferences).toStrictEqual({})
  })

  it("saves each change on top of the earlier ones in the grid's cookie and deletes the cookie on reset", () => {
    const { result } = renderHook(() => useDataGridPreferences("changes"))

    act(() => {
      result.current.update({ density: DATA_GRID_DENSITY.COMPACT })
    })
    act(() => {
      result.current.update({ columnVisibility: { email: false } })
    })

    expect(result.current.preferences).toStrictEqual({ columnVisibility: { email: false }, density: DATA_GRID_DENSITY.COMPACT })
    expect(savedPreferences("changes")).toStrictEqual(result.current.preferences)

    act(() => {
      result.current.reset()
    })

    expect(result.current.preferences).toStrictEqual({})
    expect(cookieOf("changes")).toBeUndefined()
  })

  it("shows a previewed change at once and leaves the cookie as it was until the preview is committed", () => {
    storeCookie({ id: "previewed", value: JSON.stringify({ density: DATA_GRID_DENSITY.COMPACT }) })
    const { result } = renderHook(() => useDataGridPreferences("previewed"))

    act(() => {
      result.current.preview({ columnSizing: { email: 240 } })
    })

    expect(result.current.preferences).toStrictEqual({ columnSizing: { email: 240 }, density: DATA_GRID_DENSITY.COMPACT })
    expect(savedPreferences("previewed")).toStrictEqual({ density: DATA_GRID_DENSITY.COMPACT })

    act(() => {
      result.current.commit()
    })

    expect(savedPreferences("previewed")).toStrictEqual(result.current.preferences)
  })

  it(`stores a layout of up to ${String(DATA_GRID_COOKIE.MAX_VALUE_LENGTH)} encoded characters and keeps a longer one for the visit only`, () => {
    const { result } = renderHook(() => useDataGridPreferences("bounded"))
    const fits = columnOrderOfLength(DATA_GRID_COOKIE.MAX_VALUE_LENGTH)
    const tooLong = columnOrderOfLength(DATA_GRID_COOKIE.MAX_VALUE_LENGTH + 1)

    act(() => {
      result.current.update(fits)
    })

    const bounded = present(cookieOf("bounded"))

    expect(encodeURIComponent(bounded)).toHaveLength(DATA_GRID_COOKIE.MAX_VALUE_LENGTH)

    act(() => {
      result.current.update(tooLong)
    })

    expect(result.current.preferences).toStrictEqual(tooLong)
    expect(savedPreferences("bounded")).toStrictEqual(fits)

    act(() => {
      result.current.reset()
    })

    expect(result.current.preferences).toStrictEqual({})
    expect(cookieOf("bounded")).toBeUndefined()
  })

  it("keeps the layout for the visit when the browser refuses the cookie", () => {
    vi.spyOn(Document.prototype, "cookie", "set").mockReturnValue()
    const { result } = renderHook(() => useDataGridPreferences("refused"))

    act(() => {
      result.current.update({ pageSize: 50 })
    })

    expect(result.current.preferences).toStrictEqual({ pageSize: 50 })
    expect(cookieOf("refused")).toBeUndefined()
  })
})
