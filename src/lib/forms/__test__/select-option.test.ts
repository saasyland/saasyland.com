import { describe, expect, it } from "vite-plus/test"

import { selectedOption } from "~/src/lib/forms/select-option"

const OPTIONS = ["draft", "published"] as const

describe("selectedOption", () => {
  it("returns the option a select key names", () => {
    expect(selectedOption({ fallback: "draft", key: "published", options: OPTIONS })).toBe("published")
  })

  it("keeps the current option for any other key", () => {
    expect(selectedOption({ fallback: "draft", key: "archived", options: OPTIONS })).toBe("draft")
    expect(selectedOption({ fallback: "draft", key: 1, options: OPTIONS })).toBe("draft")
  })
})
