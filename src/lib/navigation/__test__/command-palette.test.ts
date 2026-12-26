import { describe, expect, it } from "vite-plus/test"

import { paletteText } from "~/src/lib/navigation/command-palette"

describe("the text a palette entry is found by", () => {
  it("joins the title and the line of detail", () => {
    expect(paletteText({ detail: "ada@example.com", title: "Ada Lovelace" })).toBe("Ada Lovelace ada@example.com")
  })
})
