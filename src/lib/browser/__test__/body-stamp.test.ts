import { describe, expect, it } from "vite-plus/test"

import { readBodyStamp } from "~/src/lib/browser/body-stamp"

describe("readBodyStamp on the server", () => {
  it("reads an empty string, as there is no document", () => {
    expect(readBodyStamp("data-test-stamp")).toBe("")
  })
})
