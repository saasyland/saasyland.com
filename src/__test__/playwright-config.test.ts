import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"

describe("flaky browser tests", () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("fail the run in CI, where a test that passes only on a retry is flaky", async () => {
    vi.stubEnv("CI", "true")

    const { CI_RETRIES, default: config } = await import("~/e2e/playwright.config")

    expect(config.retries).toBe(CI_RETRIES)
    expect(config.failOnFlakyTests).toBe(true)
  })

  it("count for nothing outside CI, where no test is retried", async () => {
    vi.stubEnv("CI", "")

    const { DEV_RETRIES, default: config } = await import("~/e2e/playwright.config")

    expect(config.retries).toBe(DEV_RETRIES)
    expect(config.failOnFlakyTests).toBe(false)
  })
})

describe("the tests against the deployed preview", () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("run alone, against preview, one at a time, without retries, browser doubles or a local server", async () => {
    vi.stubEnv("CI", "true")

    const { DEPLOYED_PROJECT, DEPLOYED_RUN_VARIABLE } = await import("~/e2e/playwright.config")
    vi.stubEnv(DEPLOYED_RUN_VARIABLE, "true")
    vi.resetModules()
    const { default: config } = await import("~/e2e/playwright.config")

    expect(config.webServer).toBeUndefined()
    expect(config.globalSetup).toBeUndefined()

    const [project, ...otherProjects] = present(config.projects)

    expect(otherProjects).toStrictEqual([])
    expect(project).toMatchObject({ fullyParallel: false, name: DEPLOYED_PROJECT, retries: 0, testDir: "./deployed", workers: 1 })
    expect(project?.use).toMatchObject({ baseURL: `https://${DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]}`, browserDoublesEnabled: false })
  })

  it("stay out of the local run, which starts the test server", async () => {
    vi.stubEnv("CI", "")

    const { DEPLOYED_PROJECT, default: config } = await import("~/e2e/playwright.config")

    expect(config.projects?.map(({ name }) => name)).not.toContain(DEPLOYED_PROJECT)
    expect(config.webServer).toHaveProperty("reuseExistingServer", true)
  })

  it("stay out of the local run when the switch is set to false", async () => {
    vi.stubEnv("CI", "")

    const { DEPLOYED_RUN_VARIABLE } = await import("~/e2e/playwright.config")
    vi.stubEnv(DEPLOYED_RUN_VARIABLE, "false")
    vi.resetModules()
    const { DEPLOYED_PROJECT, default: config } = await import("~/e2e/playwright.config")

    expect(config.projects?.map(({ name }) => name)).not.toContain(DEPLOYED_PROJECT)
    expect(config.webServer).toHaveProperty("reuseExistingServer", true)
  })
})
