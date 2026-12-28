import { describe, expect, it } from "vite-plus/test"

import { totalOf } from "~/src/lib/collections/total"

const hoursOf = ({ hours }: { readonly hours: number }): number => hours

describe(totalOf, () => {
  it("adds up the value of each row, and gives zero without rows", () => {
    expect(totalOf({ rows: [{ hours: 2 }, { hours: 3.5 }, { hours: 10 }], value: hoursOf })).toBe(15.5)
    expect(totalOf({ rows: [], value: hoursOf })).toBe(0)
  })
})
