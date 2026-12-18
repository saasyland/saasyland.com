import { describe, expect, it } from "vite-plus/test"

import { selectedOption } from "~/src/lib/select-option"

const OPTIONS = ["draft", "published"] as const

describe("selectedOption", () => {
  it("returns the option a select key names", () => {
    expect(selectedOption({ key: "published", options: OPTIONS })).toBe("published")
  })

  it("returns nothing for any other key", () => {
    expect(selectedOption({ key: "archived", options: OPTIONS })).toBeUndefined()
    expect(selectedOption({ key: 1, options: OPTIONS })).toBeUndefined()
  })
})
