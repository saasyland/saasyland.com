import { describe, expect, it, vi } from "vite-plus/test"

import { appHostsForMode } from "~/src/platform/hosts"
import { LOCAL_SERVER, LOCAL_SERVER_ORIGIN, TEST_SERVER_PORTS } from "~/src/platform/local-server"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import playwrightConfig, { createPlaywrightConfig, playwrightServer } from "~/e2e/playwright.config"
import viteConfig from "~/vite.config"

vi.mock(import("vite-plus"), async (importOriginal) => ({ ...(await importOriginal()), lazyPlugins: () => [] }))

describe("local server", () => {
  it("binds the preview server that prerendering crawls to the loopback address, so no request resolves localhost", () => {
    expect(viteConfig({ command: "serve", isPreview: true, mode: ENVIRONMENT.TEST }).preview).toStrictEqual({
      host: LOCAL_SERVER.HOST,
      port: LOCAL_SERVER.PORT,
    })
  })

  it("sends the browser suite to the address the preview server binds", () => {
    expect(playwrightConfig.use?.baseURL).toBe(LOCAL_SERVER_ORIGIN)
    expect(playwrightConfig.webServer).toHaveProperty("url", LOCAL_SERVER_ORIGIN)
  })

  it("is a host the test build trusts", () => {
    expect(appHostsForMode(ENVIRONMENT.TEST)).toContain(new URL(LOCAL_SERVER_ORIGIN).host)
  })
})

describe("browser suite port", () => {
  it("serves and opens the port of PLAYWRIGHT_BASE_URL, the one place a worktree chooses it", () => {
    const url = `http://${LOCAL_SERVER.HOST}:${String(TEST_SERVER_PORTS.LAST)}`
    const environment = { PLAYWRIGHT_BASE_URL: url }

    const config = createPlaywrightConfig(environment)

    expect(playwrightServer(environment).port).toBe(String(TEST_SERVER_PORTS.LAST))
    expect(config.use?.baseURL).toBe(url)
    expect(config.webServer).toHaveProperty("url", url)
    expect(config.webServer).toHaveProperty(
      "command",
      expect.stringContaining(`bun run start:test --port ${String(TEST_SERVER_PORTS.LAST)}`),
    )
  })

  it("refuses a port the test build does not trust before it builds anything", () => {
    const host = `${LOCAL_SERVER.HOST}:${String(TEST_SERVER_PORTS.LAST + 1)}`

    expect(() => createPlaywrightConfig({ PLAYWRIGHT_BASE_URL: `http://${host}` })).toThrow(`The test build does not trust ${host}.`)
  })

  it("checks the server on that port before the first test when Playwright may reuse it, outside CI", () => {
    const config = createPlaywrightConfig({ CI: "" })

    expect(config.webServer).toHaveProperty("reuseExistingServer", true)
    expect(config.globalSetup).toBe("./global-setup.ts")
  })

  it("leaves the check out in CI, where Playwright never reuses a server", () => {
    const config = createPlaywrightConfig({ CI: "true" })

    expect(config.webServer).toHaveProperty("reuseExistingServer", false)
    expect(config.globalSetup).toBeUndefined()
  })
})
