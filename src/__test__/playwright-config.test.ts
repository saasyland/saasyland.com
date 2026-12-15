import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

describe("flaky browser tests", () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("fail the run in CI, where a test that passes only on a retry is flaky", async () => {
    vi.stubEnv("CI", "true")

    const { CI_RETRIES, default: config } = await import("~/playwright.config")

    expect(config.retries).toBe(CI_RETRIES)
    expect(config.failOnFlakyTests).toBe(true)
  })

  it("count for nothing outside CI, where no test is retried", async () => {
    vi.stubEnv("CI", "")

    const { DEV_RETRIES, default: config } = await import("~/playwright.config")

    expect(config.retries).toBe(DEV_RETRIES)
    expect(config.failOnFlakyTests).toBe(false)
  })
})
