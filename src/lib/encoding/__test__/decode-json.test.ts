import { describe, expect, it } from "vite-plus/test"

import { decodeJson } from "~/src/lib/encoding/decode-json"

describe("decodeJson", () => {
  it("returns the value of a JSON text in a list, a null included", () => {
    expect(decodeJson('{ "tier": "core" }')).toStrictEqual([{ tier: "core" }])
    expect(decodeJson("null")).toStrictEqual([null])
  })

  it("returns an empty list for a text that is not JSON", () => {
    expect(decodeJson("{ tier")).toStrictEqual([])
  })
})
