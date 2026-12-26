import { describe, expect, it } from "vite-plus/test"

import { omit } from "~/src/lib/collections/omit"

describe("omit", () => {
  it("copies an object without the keys named, and leaves the original as it was", () => {
    const original = { id: "a", key: "secret", status: "active" }

    expect(omit({ keys: ["key", "status"], object: original })).toStrictEqual({ id: "a" })
    expect(original).toStrictEqual({ id: "a", key: "secret", status: "active" })
  })
})
