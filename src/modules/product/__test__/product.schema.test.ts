import { describe, expect, it } from "vite-plus/test"

import { product } from "~/src/modules/product/product.schema"

describe("product schema", () => {
  it("stores its statuses and types with these values", () => {
    expect(product.status.enumValues).toStrictEqual(["draft", "published", "archived"])
    expect(product.type.enumValues).toStrictEqual(["one_time", "subscription", "course"])
  })
})
