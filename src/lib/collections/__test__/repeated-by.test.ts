import { describe, expect, it } from "vite-plus/test"

import { repeatedBy } from "~/src/lib/collections/repeated-by"

describe("repeatedBy", () => {
  it("returns every item whose key an earlier item has", () => {
    const items = [
      { position: 1, slug: "a" },
      { position: 2, slug: "b" },
      { position: 3, slug: "a" },
      { position: 4, slug: "a" },
    ]

    expect(repeatedBy({ items, key: ({ slug }) => slug })).toStrictEqual([
      { position: 3, slug: "a" },
      { position: 4, slug: "a" },
    ])
  })

  it("returns nothing when every key is different", () => {
    expect(repeatedBy({ items: ["a", "b"], key: (item) => item })).toStrictEqual([])
  })
})
