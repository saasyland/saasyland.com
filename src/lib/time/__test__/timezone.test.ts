import { describe, expect, it } from "vite-plus/test"

import { resolveTimezone } from "~/src/lib/time/timezone"

describe(resolveTimezone, () => {
  it.each([
    ["Asia/Calcutta", "Asia/Kolkata"],
    ["Europe/Kiev", "Europe/Kyiv"],
  ] as const)("gives %s and %s one name, so an old name that a browser reports finds its time zone in the list", (old, current) => {
    expect(resolveTimezone(old)).toBe(resolveTimezone(current))
  })

  it("names the time zone of the browser when it gets none", () => {
    expect(resolveTimezone()).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone)
  })
})
