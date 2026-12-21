import { describe, expect, it } from "vite-plus/test"

import { category } from "~/src/modules/category/category.schema"

describe("category schema", () => {
  it("stores its icons, kinds and visibilities with these values", () => {
    expect(category.icon.enumValues).toStrictEqual(["Archive", "FolderOpen", "Puzzle"])
    expect(category.kind.enumValues).toStrictEqual(["category", "collection"])
    expect(category.visibility.enumValues).toStrictEqual(["public", "hidden"])
  })
})
