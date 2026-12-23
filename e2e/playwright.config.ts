import { type PlaywrightTestConfig, defineConfig, devices } from "@playwright/test"
import * as zod from "zod"

import { LOCAL_SERVER, LOCAL_SERVER_ORIGIN, TEST_HOSTS, TEST_SERVER_PORTS } from "~/src/platform/local-server"

import { DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"

import {
  VISUAL_BROWSER_VARIABLE,
  VISUAL_COLOR_SCHEME,
  VISUAL_MAX_DIFF_PIXEL_RATIO,
  VISUAL_PROJECT,
  VISUAL_SNAPSHOT_PATH,
  VISUAL_SPECS,
  VISUAL_TIMEZONE,
} from "~/e2e/data/visual"
import type { AppOptions } from "~/e2e/fixtures/test"

export const PLAYWRIGHT_CONFIG_DIRECTORY = "e2e"
export const DEPLOYED_PROJECT = "deployed"
export const DEPLOYED_RUN_VARIABLE = "PLAYWRIGHT_DEPLOYED"

const EXPECT_TIMEOUT_MS = 10_000
const DEPLOYED_EXPECT_TIMEOUT_MS = 30_000
const DEPLOYED_TIMEOUT_MS = 600_000
const DEPLOYED_REPORT = "../playwright-report/journey"

type AppConfig = PlaywrightTestConfig<AppOptions>
type AppProject = NonNullable<AppConfig["projects"]>[number]

const visualProject = (wsEndpoint: string): AppProject => ({
  expect: { timeout: EXPECT_TIMEOUT_MS, toHaveScreenshot: { maxDiffPixelRatio: VISUAL_MAX_DIFF_PIXEL_RATIO } },
  name: VISUAL_PROJECT,
  snapshotPathTemplate: VISUAL_SNAPSHOT_PATH,
  testMatch: VISUAL_SPECS,
  use: {
    ...devices["Desktop Chrome"],
    colorScheme: VISUAL_COLOR_SCHEME,
    connectOptions: { exposeNetwork: "<loopback>", wsEndpoint },
    contextOptions: { reducedMotion: "reduce" },
    timezoneId: VISUAL_TIMEZONE,
  },
})

export const CI_RETRIES = 2
export const DEV_RETRIES = 0
export const CI_WORKERS = 2
export const LOCAL_WORKERS = 1
const E2E_TIMEOUT_MS = 60_000

type Run = Pick<AppConfig, "globalSetup" | "projects" | "reporter" | "webServer">

export const playwrightServer = (environment: NodeJS.ProcessEnv): { readonly port: string; readonly url: string } => {
  const url = environment["PLAYWRIGHT_BASE_URL"] ?? LOCAL_SERVER_ORIGIN

  return { port: new URL(url).port, url }
}

const localRun = ({
  isCI,
  port,
  url,
  visualBrowser,
}: {
  readonly isCI: boolean
  readonly port: string
  readonly url: string
  readonly visualBrowser: string
}): Run => {
  const startCommand = `bun run start:test --port ${port}`

  return {
    ...(isCI ? {} : { globalSetup: "./global-setup.ts" }),
    projects: [
      { name: "chromium", testIgnore: VISUAL_SPECS, use: { ...devices["Desktop Chrome"] } },
      { name: "webkit", testIgnore: VISUAL_SPECS, use: { ...devices["Desktop Safari"] } },
      ...(visualBrowser === "" ? [] : [visualProject(visualBrowser)]),
    ],
    reporter: isCI ? [["github"], ["blob"]] : [["list"], ["html", { open: "on-failure" }]],
    webServer: {
      command: isCI ? startCommand : `bun run db:reset:test && bun run build:test && ${startCommand}`,
      reuseExistingServer: !isCI,
      timeout: 600_000,
      url,
    },
  }
}

const deployedRun = ({ isCI }: { readonly isCI: boolean }): Run => ({
  projects: [
    {
      expect: { timeout: DEPLOYED_EXPECT_TIMEOUT_MS },
      fullyParallel: false,
      name: DEPLOYED_PROJECT,
      outputDir: "../test-results/journey",
      retries: 0,
      testDir: "./deployed",
      timeout: DEPLOYED_TIMEOUT_MS,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `https://${DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]}`,
        browserDoublesEnabled: false,
        navigationTimeout: E2E_TIMEOUT_MS,
        screenshot: "only-on-failure",
        trace: "retain-on-failure",
        video: "retain-on-failure",
      },
      workers: 1,
    },
  ],
  reporter: [
    [isCI ? "github" : "list"],
    ["html", { open: "never", outputFolder: DEPLOYED_REPORT }],
    ["json", { outputFile: `${DEPLOYED_REPORT}.json` }],
  ],
})

export const createPlaywrightConfig = (environment: NodeJS.ProcessEnv): AppConfig => {
  const isCI = Boolean(environment["CI"])
  const isDeployedRun = zod.stringbool().default(false).parse(environment[DEPLOYED_RUN_VARIABLE])
  const { port, url } = playwrightServer(environment)
  const { host } = new URL(url)
  const visualBrowser = environment[VISUAL_BROWSER_VARIABLE] ?? ""

  if (!isDeployedRun && !TEST_HOSTS.includes(host)) {
    throw new Error(
      `The test build does not trust ${host}. Set PLAYWRIGHT_BASE_URL to http://${LOCAL_SERVER.HOST}:<port>, with port ${String(LOCAL_SERVER.PORT)} or a free port from ${String(TEST_SERVER_PORTS.FIRST)} to ${String(TEST_SERVER_PORTS.LAST)}.`,
    )
  }

  return defineConfig<AppOptions>({
    expect: {
      timeout: EXPECT_TIMEOUT_MS,
    },
    failOnFlakyTests: isCI,
    forbidOnly: isCI,
    fullyParallel: true,
    ...(isDeployedRun ? deployedRun({ isCI }) : localRun({ isCI, port, url, visualBrowser })),
    retries: isCI ? CI_RETRIES : DEV_RETRIES,
    testDir: "./specs",
    timeout: E2E_TIMEOUT_MS,
    use: {
      baseURL: url,
      navigationTimeout: E2E_TIMEOUT_MS,
      screenshot: "only-on-failure",
      trace: isCI ? "on-first-retry" : "retain-on-failure",
      video: isCI ? "retain-on-failure" : "off",
    },
    workers: isCI ? CI_WORKERS : LOCAL_WORKERS,
  })
}

const TEST_SERVER = playwrightServer(process.env)

export const SERVER_PORT = TEST_SERVER.port
export const SERVER_URL = TEST_SERVER.url

export default createPlaywrightConfig(process.env)
