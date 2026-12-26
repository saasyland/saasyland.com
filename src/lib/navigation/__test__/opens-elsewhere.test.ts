import { describe, expect, it } from "vite-plus/test"

import { opensElsewhere } from "~/src/lib/navigation/opens-elsewhere"

const PLAIN_CLICK = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false } as const

describe("opens elsewhere", () => {
  it("is false for a plain click and true for a click with any modifier", () => {
    expect(opensElsewhere(PLAIN_CLICK)).toBe(false)
    expect(opensElsewhere({ ...PLAIN_CLICK, altKey: true })).toBe(true)
    expect(opensElsewhere({ ...PLAIN_CLICK, ctrlKey: true })).toBe(true)
    expect(opensElsewhere({ ...PLAIN_CLICK, metaKey: true })).toBe(true)
    expect(opensElsewhere({ ...PLAIN_CLICK, shiftKey: true })).toBe(true)
  })
})
