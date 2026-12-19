import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { useSearchDraft } from "~/src/hooks/use-search-draft"

const renderDraft = (initialProps?: string) => renderHook((committed: string | undefined) => useSearchDraft(committed), { initialProps })

describe("search draft", () => {
  it("shows the committed search until the reader types, and then what they typed", () => {
    const { rerender, result } = renderDraft()
    expect(result.current.draft).toBe("")

    rerender("release")
    expect(result.current.draft).toBe("release")

    act(() => {
      result.current.setDraft("release no")
    })
    expect(result.current.draft).toBe("release no")
  })

  it("keeps a newer draft when an older one is committed", () => {
    const { rerender, result } = renderDraft()
    act(() => {
      result.current.setDraft("form")
    })
    rerender("for")

    expect(result.current.draft).toBe("form")
  })

  it("empties the draft when the committed search is cleared", () => {
    const { rerender, result } = renderDraft("form")
    act(() => {
      result.current.setDraft("forms")
    })
    rerender(undefined)

    expect(result.current.draft).toBe("")
  })
})
