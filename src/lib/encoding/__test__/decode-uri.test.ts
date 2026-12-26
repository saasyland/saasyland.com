import { describe, expect, it } from "vite-plus/test"

import { decodeUri } from "~/src/lib/encoding/decode-uri"

describe("decoding part of an address", () => {
  it("decodes the escaped characters", () => {
    expect(decodeUri("prix-r%C3%A9gionaux")).toBe("prix-régionaux")
  })

  it("returns a text with a malformed escape as it is", () => {
    expect(decodeUri("100%-static")).toBe("100%-static")
  })
})
