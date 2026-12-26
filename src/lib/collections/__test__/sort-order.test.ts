import { describe, expect, it } from "vite-plus/test"

import { codeUnitOrder, firstDifference } from "~/src/lib/collections/sort-order"

describe("codeUnitOrder", () => {
  it("orders strings by their UTF-16 code units, as a sort without a compare function does, whatever the machine's locale", () => {
    const words = ["éclair", "b", "Zebra", "a", "10", "9", "a"]

    expect(words.toSorted(codeUnitOrder)).toStrictEqual(["10", "9", "Zebra", "a", "a", "b", "éclair"])
    expect(codeUnitOrder("a", "b")).toBe(-1)
    expect(codeUnitOrder("b", "a")).toBe(1)
    expect(codeUnitOrder("a", "a")).toBe(0)
  })
})

describe("firstDifference", () => {
  it("returns the first comparison that is not a tie, so a sort can break ties by the next key", () => {
    expect(firstDifference(0, -2, 3)).toBe(-2)
    expect(firstDifference(4, -1)).toBe(4)
    expect(firstDifference(0, 0)).toBe(0)
  })
})
