import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"

import { useDataGridPreferences } from "~/src/hooks/data-grid/use-data-grid-preferences"

import { writeCookie } from "~/src/lib/browser/write-cookie"
import { savedLayout, storeLayout, storedLayout } from "~/src/lib/testing/lib/grid-layout"
import { present } from "~/src/lib/testing/lib/present"

const COLUMN_ORDER_ONLY = encodeURIComponent('{"columnOrder":[""]}').length

const columnOrderOfLength = (length: number): { readonly columnOrder: string[] } => ({
  columnOrder: ["a".repeat(length - COLUMN_ORDER_ONLY)],
})

describe("data grid preferences in the browser", () => {
  it("reads the layout a grid saved earlier in this browser's cookie", () => {
    storeLayout({ id: "saved", layout: { density: TABLE.DENSITY.COMPACT, pageSize: 25 } })

    const { result } = renderHook(() => useDataGridPreferences("saved"))

    expect(result.current.preferences).toStrictEqual({ density: TABLE.DENSITY.COMPACT, pageSize: 25 })
  })

  it("starts from nothing when the saved layout is not JSON or not a layout", () => {
    writeCookie({ name: `${TABLE.COOKIE.PREFIX}broken`, value: "{" })
    storeLayout({ id: "foreign", layout: { pageSize: 7 } })

    expect(renderHook(() => useDataGridPreferences("broken")).result.current.preferences).toStrictEqual({})
    expect(renderHook(() => useDataGridPreferences("foreign")).result.current.preferences).toStrictEqual({})
  })

  it("saves each change on top of the earlier ones in the grid's cookie and deletes the cookie on reset", () => {
    const { result } = renderHook(() => useDataGridPreferences("changes"))

    act(() => {
      result.current.update({ density: TABLE.DENSITY.COMPACT })
    })
    act(() => {
      result.current.update({ columnVisibility: { email: false } })
    })

    expect(result.current.preferences).toStrictEqual({ columnVisibility: { email: false }, density: TABLE.DENSITY.COMPACT })
    expect(savedLayout("changes")).toStrictEqual(result.current.preferences)

    act(() => {
      result.current.reset()
    })

    expect(result.current.preferences).toStrictEqual({})
    expect(storedLayout("changes")).toBeUndefined()
  })

  it("shows a previewed change at once and leaves the cookie as it was until the preview is committed", () => {
    storeLayout({ id: "previewed", layout: { density: TABLE.DENSITY.COMPACT } })
    const { result } = renderHook(() => useDataGridPreferences("previewed"))

    act(() => {
      result.current.preview({ columnSizing: { email: 240 } })
    })

    expect(result.current.preferences).toStrictEqual({ columnSizing: { email: 240 }, density: TABLE.DENSITY.COMPACT })
    expect(savedLayout("previewed")).toStrictEqual({ density: TABLE.DENSITY.COMPACT })

    act(() => {
      result.current.commit()
    })

    expect(savedLayout("previewed")).toStrictEqual(result.current.preferences)
  })

  it(`stores a layout of up to ${TABLE.COOKIE.MAX_VALUE_LENGTH} encoded characters and keeps a longer one for the visit only`, () => {
    const { result } = renderHook(() => useDataGridPreferences("bounded"))
    const fits = columnOrderOfLength(TABLE.COOKIE.MAX_VALUE_LENGTH)
    const tooLong = columnOrderOfLength(TABLE.COOKIE.MAX_VALUE_LENGTH + 1)

    act(() => {
      result.current.update(fits)
    })

    const bounded = present(storedLayout("bounded"))

    expect(encodeURIComponent(bounded)).toHaveLength(TABLE.COOKIE.MAX_VALUE_LENGTH)

    act(() => {
      result.current.update(tooLong)
    })

    expect(result.current.preferences).toStrictEqual(tooLong)
    expect(savedLayout("bounded")).toStrictEqual(fits)

    act(() => {
      result.current.reset()
    })

    expect(result.current.preferences).toStrictEqual({})
    expect(storedLayout("bounded")).toBeUndefined()
  })

  it("keeps the layout for the visit when the browser refuses the cookie", () => {
    vi.spyOn(Document.prototype, "cookie", "set").mockReturnValue()
    const { result } = renderHook(() => useDataGridPreferences("refused"))

    act(() => {
      result.current.update({ pageSize: 50 })
    })

    expect(result.current.preferences).toStrictEqual({ pageSize: 50 })
    expect(storedLayout("refused")).toBeUndefined()
  })
})
