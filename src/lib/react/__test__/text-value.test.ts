import { describe, expect, it } from "vite-plus/test"

import { textValueOf } from "~/src/lib/react/text-value"

describe("textValueOf", () => {
  it("reads the text value from text children", () => {
    expect(textValueOf("Rename the file")).toBe("Rename the file")
  })

  it("reads the text value from a number child", () => {
    expect(textValueOf(25)).toBe("25")
  })

  it("is empty for children that are not text", () => {
    expect(textValueOf(["Rename", "the file"])).toBe("")
  })
})
