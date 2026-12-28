import { describe, expect, it } from "vite-plus/test"

import { isoDate } from "~/src/lib/time/iso-date"

describe(isoDate, () => {
  it.each([new Date("2026-12-05T23:30:00.000Z"), "2026-12-05T23:30:00.000Z", "2026-12-06T00:30:00.000+01:00", "2026-12-05"])(
    "gives the UTC day of %s",
    (moment) => {
      expect(isoDate(moment)).toBe("2026-12-05")
    },
  )
})
