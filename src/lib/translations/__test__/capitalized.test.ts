import { describe, expect, it } from "vite-plus/test"

import { capitalized } from "~/src/lib/translations/capitalized"

describe("capitalized", () => {
  it("writes the first letter in capitals and leaves the rest as it was", () => {
    expect(capitalized("ändern")).toBe("Ändern")
    expect(capitalized("cookie-Banner")).toBe("Cookie-Banner")
    expect(capitalized("Projekt")).toBe("Projekt")
    expect(capitalized("2 Tage")).toBe("2 Tage")
  })
})
