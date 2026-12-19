import { describe, expect, it } from "vite-plus/test"

import { resolveTimezone } from "~/src/lib/timezone"

describe("resolveTimezone", () => {
  it("gives a zone and its older name the same name", () => {
    expect(resolveTimezone("Asia/Calcutta")).toBe(resolveTimezone("Asia/Kolkata"))
  })

  it("reads the machine's own zone without an argument", () => {
    expect(resolveTimezone()).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone)
  })
})
