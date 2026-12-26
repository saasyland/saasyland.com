import { describe, expect, it } from "vite-plus/test"

import { countWords } from "~/src/lib/checks/word-count"

describe("countWords", () => {
  it("counts the words between runs of whitespace, ignoring the ends", () => {
    expect(countWords("  one two\n\nthree\tfour  ")).toBe(4)
  })
})
