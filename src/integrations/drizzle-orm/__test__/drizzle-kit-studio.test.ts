import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

const DRIZZLE_KIT_CLI = "node_modules/drizzle-kit/bin.cjs"

const d1HttpBridge = (): string => {
  const source = readFileSync(DRIZZLE_KIT_CLI, "utf8")
  const start = source.indexOf('if (driver2 === "d1-http")')

  return source.slice(start, source.indexOf("remoteBatchCallback", start))
}

describe("the d1-http bridge of drizzle-kit, which Drizzle Studio uses for a remote D1 database", () => {
  it("answers a statement on one of D1's reserved _cf_ tables without sending it to D1", () => {
    const bridge = d1HttpBridge()

    expect(bridge.indexOf("touchesCloudflareInternal(sql)")).toBeGreaterThan(0)
    expect(bridge.indexOf("touchesCloudflareInternal(sql)")).toBeLessThan(bridge.indexOf("await fetch2("))
  })

  it("leaves D1's reserved _cf_ tables out of what sqlite_master and PRAGMA statements return", () => {
    expect(d1HttpBridge()).toContain("listsSchema(sql) ? allRows.filter(")
  })
})
