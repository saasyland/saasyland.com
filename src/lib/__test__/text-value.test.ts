import { describe, expect, it } from "vite-plus/test"

import { textValueProps } from "~/src/lib/text-value"

describe("textValueProps", () => {
  it("reads the text value from text children", () => {
    expect(textValueProps("Rename the file")).toStrictEqual({ textValue: "Rename the file" })
  })

  it("reads the text value from a number child", () => {
    expect(textValueProps(25)).toStrictEqual({ textValue: "25" })
  })

  it("leaves the text value out for children that are not text", () => {
    expect(textValueProps(["Rename", "the file"])).toStrictEqual({})
  })
})
