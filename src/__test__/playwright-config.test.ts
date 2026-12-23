import { describe, expect, it } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { CI_RETRIES, DEPLOYED_PROJECT, DEPLOYED_RUN_VARIABLE, DEV_RETRIES, createPlaywrightConfig } from "~/e2e/playwright.config"

describe("flaky browser tests", () => {
  it("fail the run in CI, where a test that passes only on a retry is flaky", () => {
    const config = createPlaywrightConfig({ CI: "true" })

    expect(config.retries).toBe(CI_RETRIES)
    expect(config.failOnFlakyTests).toBe(true)
  })

  it("count for nothing outside CI, where no test is retried", () => {
    const config = createPlaywrightConfig({ CI: "" })

    expect(config.retries).toBe(DEV_RETRIES)
    expect(config.failOnFlakyTests).toBe(false)
  })
})

describe("the tests against the deployed preview", () => {
  it("run alone, against preview, one at a time, without retries, browser doubles or a local server", () => {
    const config = createPlaywrightConfig({ CI: "true", [DEPLOYED_RUN_VARIABLE]: "true" })

    expect(config.webServer).toBeUndefined()
    expect(config.globalSetup).toBeUndefined()

    const [project, ...otherProjects] = present(config.projects)

    expect(otherProjects).toStrictEqual([])
    expect(project).toMatchObject({ fullyParallel: false, name: DEPLOYED_PROJECT, retries: 0, testDir: "./deployed", workers: 1 })
    expect(project?.use).toMatchObject({ baseURL: `https://${DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]}`, browserDoublesEnabled: false })
  })

  it("stay out of the local run, which starts the test server", () => {
    const config = createPlaywrightConfig({ CI: "" })

    expect(config.projects?.map(({ name }) => name)).not.toContain(DEPLOYED_PROJECT)
    expect(config.webServer).toHaveProperty("reuseExistingServer", true)
  })

  it("stay out of the local run when the switch is set to false", () => {
    const config = createPlaywrightConfig({ CI: "", [DEPLOYED_RUN_VARIABLE]: "false" })

    expect(config.projects?.map(({ name }) => name)).not.toContain(DEPLOYED_PROJECT)
    expect(config.webServer).toHaveProperty("reuseExistingServer", true)
  })
})
