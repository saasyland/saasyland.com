import { type PlaywrightTestConfig, defineConfig, devices } from "@playwright/test"

import { appHostsForMode } from "~/src/integrations/cloudflare-workers/workers.hosts"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"

import {
  VISUAL_BROWSER_VARIABLE,
  VISUAL_COLOR_SCHEME,
  VISUAL_MAX_DIFF_PIXEL_RATIO,
  VISUAL_PROJECT,
  VISUAL_SNAPSHOT_PATH,
  VISUAL_SPECS,
  VISUAL_TIMEZONE,
} from "~/e2e/data/visual"
import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { CHROMIUM_TAG } from "~/e2e/fixtures/chromium"
import { APP_PREVIEW_DOMAIN } from "~/src/presentation/branding"

export const PLAYWRIGHT_CONFIG_DIRECTORY = "e2e"
export const DEPLOYED_PROJECT = "deployed"
export const DEPLOYED_RUN_VARIABLE = "PLAYWRIGHT_DEPLOYED"

const isCI = Boolean(process.env["CI"])
const isDeployedRun = e2eZodSchemas.flag.parse(process.env[DEPLOYED_RUN_VARIABLE])
const appUrl = process.env["PLAYWRIGHT_BASE_URL"] ?? LOCAL_SERVER.ORIGIN
const { host, port } = new URL(appUrl)
const startCommand = `bun run start:test --port ${port}`
const visualBrowser = process.env[VISUAL_BROWSER_VARIABLE]
const EXPECT_TIMEOUT_MS = 10_000
const DEPLOYED_EXPECT_TIMEOUT_MS = 30_000
const DEPLOYED_TIMEOUT_MS = 600_000
const DEPLOYED_REPORT = "../playwright-report/journey"

type Run = Pick<PlaywrightTestConfig<E2e["appOptions"]>, "globalSetup" | "projects" | "reporter" | "webServer">

const visualProject = (wsEndpoint: string): NonNullable<Run["projects"]>[number] => ({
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

if (!isDeployedRun && !appHostsForMode(ENVIRONMENT.NAME.TEST).includes(host)) {
  throw new Error(
    `The test build does not trust ${host}. Set PLAYWRIGHT_BASE_URL to http://${LOCAL_SERVER.ADDRESS.HOST}:<port>, with port ${LOCAL_SERVER.ADDRESS.PORT} or a free port from ${LOCAL_SERVER.TEST_PORTS.FIRST} to ${LOCAL_SERVER.TEST_PORTS.LAST}.`,
  )
}

export const SERVER_PORT = port
export const SERVER_URL = appUrl
export const CI_RETRIES = 2
export const DEV_RETRIES = 0
export const CI_WORKERS = 2
export const LOCAL_WORKERS = 1
const E2E_TIMEOUT_MS = 60_000

const localRun: Run = {
  ...(isCI ? {} : { globalSetup: "./global-setup.ts" }),
  projects: [
    { name: "chromium", testIgnore: VISUAL_SPECS, use: { ...devices["Desktop Chrome"] } },
    { grepInvert: new RegExp(CHROMIUM_TAG, "u"), name: "webkit", testIgnore: VISUAL_SPECS, use: { ...devices["Desktop Safari"] } },
    ...(visualBrowser ? [visualProject(visualBrowser)] : []),
  ],
  reporter: isCI ? [["github"], ["blob"]] : [["list"], ["html", { open: "on-failure" }]],
  webServer: {
    command: isCI ? startCommand : `bun run db:reset:test && bun run build:test && ${startCommand}`,
    reuseExistingServer: !isCI,
    timeout: 600_000,
    url: appUrl,
  },
}

const deployedRun: Run = {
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
        baseURL: `https://${APP_PREVIEW_DOMAIN}`,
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
}

export default defineConfig<E2e["appOptions"]>({
  expect: {
    timeout: EXPECT_TIMEOUT_MS,
  },
  failOnFlakyTests: isCI,
  forbidOnly: isCI,
  fullyParallel: true,
  ...(isDeployedRun ? deployedRun : localRun),
  retries: isCI ? CI_RETRIES : DEV_RETRIES,
  testDir: "./specs",
  timeout: E2E_TIMEOUT_MS,
  use: {
    baseURL: appUrl,
    navigationTimeout: E2E_TIMEOUT_MS,
    screenshot: "only-on-failure",
    trace: isCI ? "on-first-retry" : "retain-on-failure",
    video: isCI ? "retain-on-failure" : "off",
  },
  workers: isCI ? CI_WORKERS : LOCAL_WORKERS,
})
