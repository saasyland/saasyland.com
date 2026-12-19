import { describe, expect, it } from "vite-plus/test"

import { nextPosition, placeItems, reorder } from "~/src/modules/_core/utils/ordering"

const ITEMS = [
  { id: "a", position: 1 },
  { id: "b", position: 2 },
  { id: "c", position: 3 },
  { id: "d", position: 4 },
]

const SPARSE = [
  { id: "a", position: 1 },
  { id: "b", position: 4 },
  { id: "c", position: 9 },
]

describe("ordering", () => {
  it("moves an item to any place and returns only the items whose position changes", () => {
    expect(reorder({ id: "d", items: ITEMS, position: 1 })).toStrictEqual([
      { id: "d", position: 1 },
      { id: "a", position: 2 },
      { id: "b", position: 3 },
      { id: "c", position: 4 },
    ])
    expect(reorder({ id: "a", items: ITEMS, position: 3 })).toStrictEqual([
      { id: "b", position: 1 },
      { id: "c", position: 2 },
      { id: "a", position: 3 },
    ])
    expect(reorder({ id: "b", items: ITEMS, position: 3 })).toStrictEqual([
      { id: "c", position: 2 },
      { id: "b", position: 3 },
    ])
  })

  it("keeps a place past either end at that end", () => {
    expect(reorder({ id: "b", items: ITEMS, position: 0 })).toStrictEqual([
      { id: "b", position: 1 },
      { id: "a", position: 2 },
    ])
    expect(reorder({ id: "c", items: ITEMS, position: 40 })).toStrictEqual([
      { id: "d", position: 3 },
      { id: "c", position: 4 },
    ])
  })

  it("numbers a sparse list from one", () => {
    expect(reorder({ id: "a", items: SPARSE, position: 1 })).toStrictEqual([
      { id: "b", position: 2 },
      { id: "c", position: 3 },
    ])
  })

  it("changes nothing for an item already in its place or an unknown item", () => {
    expect(reorder({ id: "b", items: ITEMS, position: 2 })).toStrictEqual([])
    expect(reorder({ id: "z", items: ITEMS, position: 1 })).toStrictEqual([])
  })

  it("places items one after another and leaves an unknown item out", () => {
    const placed = placeItems({
      items: ITEMS,
      places: [
        { id: "d", position: 2 },
        { id: "a", position: 40 },
        { id: "z", position: 1 },
      ],
    })

    expect(placed.map(({ id }) => id)).toStrictEqual(["d", "b", "c", "a"])
    expect(placeItems({ items: ITEMS, places: [] })).toBe(ITEMS)
  })

  it("places a new item after the highest position", () => {
    expect(nextPosition(SPARSE)).toBe(10)
    expect(nextPosition([])).toBe(1)
  })
})
