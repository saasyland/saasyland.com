import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { appHostsForMode } from "~/src/integrations/cloudflare-workers/workers.hosts"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"

import playwrightConfig from "~/e2e/playwright.config"
import viteConfig from "~/vite.config"

vi.mock(import("vite-plus"), async (importOriginal) => ({ ...(await importOriginal()), lazyPlugins: () => [] }))

describe("local server", () => {
  it("binds the preview server that prerendering crawls to the loopback address, so no request resolves localhost", () => {
    expect(viteConfig({ command: "serve", isPreview: true, mode: ENVIRONMENT.NAME.TEST }).preview).toStrictEqual({
      host: LOCAL_SERVER.ADDRESS.HOST,
      port: LOCAL_SERVER.ADDRESS.PORT,
    })
  })

  it("sends the browser suite to the address the preview server binds", () => {
    expect(playwrightConfig.use?.baseURL).toBe(LOCAL_SERVER.ORIGIN)
    expect(playwrightConfig.webServer).toHaveProperty("url", LOCAL_SERVER.ORIGIN)
  })

  it("is a host the test build trusts", () => {
    expect(appHostsForMode(ENVIRONMENT.NAME.TEST)).toContain(new URL(LOCAL_SERVER.ORIGIN).host)
  })
})

describe("browser suite port", () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it("serves and opens the port of PLAYWRIGHT_BASE_URL, the one place a worktree chooses it", async () => {
    const url = `http://${LOCAL_SERVER.ADDRESS.HOST}:${LOCAL_SERVER.TEST_PORTS.LAST}`
    vi.stubEnv("PLAYWRIGHT_BASE_URL", url)

    const { SERVER_PORT, default: config } = await import("~/e2e/playwright.config")

    expect(SERVER_PORT).toBe(String(LOCAL_SERVER.TEST_PORTS.LAST))
    expect(config.use?.baseURL).toBe(url)
    expect(config.webServer).toHaveProperty("url", url)
    expect(config.webServer).toHaveProperty("command", expect.stringContaining(`bun run start:test --port ${LOCAL_SERVER.TEST_PORTS.LAST}`))
  })

  it("refuses a port the test build does not trust before it builds anything", async () => {
    const host = `${LOCAL_SERVER.ADDRESS.HOST}:${LOCAL_SERVER.TEST_PORTS.LAST + 1}`
    vi.stubEnv("PLAYWRIGHT_BASE_URL", `http://${host}`)

    await expect(import("~/e2e/playwright.config")).rejects.toThrow(`The test build does not trust ${host}.`)
  })

  it("checks the server on that port before the first test when Playwright may reuse it, outside CI", async () => {
    vi.stubEnv("CI", "")

    const { default: config } = await import("~/e2e/playwright.config")

    expect(config.webServer).toHaveProperty("reuseExistingServer", true)
    expect(config.globalSetup).toBe("./global-setup.ts")
  })

  it("leaves the check out in CI, where Playwright never reuses a server", async () => {
    vi.stubEnv("CI", "true")

    const { default: config } = await import("~/e2e/playwright.config")

    expect(config.webServer).toHaveProperty("reuseExistingServer", false)
    expect(config.globalSetup).toBeUndefined()
  })
})
