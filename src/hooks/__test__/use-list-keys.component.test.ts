import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { useListKeys } from "~/src/hooks/use-list-keys"

const TWO = 2
const THREE = 3

describe(useListKeys, () => {
  it("gives every item a key that stays with it when the list grows", () => {
    const { rerender, result } = renderHook(({ count }) => useListKeys(count), { initialProps: { count: TWO } })
    const [first, second] = result.current.keys

    rerender({ count: THREE })

    expect(result.current.keys).toHaveLength(THREE)
    expect(result.current.keys.slice(0, TWO)).toStrictEqual([first, second])
    expect(new Set(result.current.keys).size).toBe(THREE)
  })

  it("drops the key of a removed item and keeps the keys of the others", () => {
    const { rerender, result } = renderHook(({ count }) => useListKeys(count), { initialProps: { count: THREE } })
    const [first, , third] = result.current.keys

    act(() => {
      result.current.removeKey(1)
    })
    rerender({ count: TWO })

    expect(result.current.keys).toStrictEqual([first, third])
  })

  it("shows only as many keys as there are items when the list shrinks without a removal", () => {
    const { rerender, result } = renderHook(({ count }) => useListKeys(count), { initialProps: { count: THREE } })

    rerender({ count: 1 })

    expect(result.current.keys).toHaveLength(1)
  })
})
