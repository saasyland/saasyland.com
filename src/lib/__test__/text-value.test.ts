import { describe, expect, it } from "vite-plus/test"

import { textValueProps } from "~/src/lib/text-value"

describe("textValueProps", () => {
  it("keeps the text value an item declares", () => {
    expect(textValueProps({ children: "Rename the file", textValue: "Rename" })).toStrictEqual({ textValue: "Rename" })
  })

  it("reads the text value from text children", () => {
    expect(textValueProps({ children: "Rename the file", textValue: undefined })).toStrictEqual({ textValue: "Rename the file" })
  })

  it("reads the text value from a number child", () => {
    expect(textValueProps({ children: 25, textValue: undefined })).toStrictEqual({ textValue: "25" })
  })

  it("leaves the text value out for children that are not text", () => {
    expect(textValueProps({ children: ["Rename", "the file"], textValue: undefined })).toStrictEqual({})
  })
})
