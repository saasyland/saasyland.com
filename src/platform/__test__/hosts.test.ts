import { describe, expect, it } from "vite-plus/test"

import { SITE_ORIGINS, appHostsForMode, isLocalMode, isRequestHost, requestHostsForMode } from "~/src/platform/hosts"

import { ENVIRONMENT, PREVIEW_ALIAS_HOST_PATTERN } from "~/src/modules/_core/constants/api"

import { APP_DOMAIN, APP_PREVIEW_DOMAIN, APP_SLUG, APP_WORKERS_DEV_DOMAIN } from "~/src/presentation/branding"

const PULL_REQUEST_PREVIEW = `pr-577-${APP_SLUG}-preview.${APP_WORKERS_DEV_DOMAIN}`

describe("deployment hosts by build mode", () => {
  it("trusts only the production domain of the branding in production", () => {
    expect(appHostsForMode(ENVIRONMENT.PRODUCTION)).toStrictEqual([APP_DOMAIN])
  })

  it("trusts only the preview domain of the branding in preview", () => {
    expect(appHostsForMode(ENVIRONMENT.PREVIEW)).toStrictEqual([APP_PREVIEW_DOMAIN])
  })

  it.each([ENVIRONMENT.DEVELOPMENT, "unknown"])("falls back to the loopback hosts in %s mode", (mode) => {
    expect(appHostsForMode(mode)).toStrictEqual(["localhost:3000", "127.0.0.1:3000"])
  })

  it("also trusts the test server ports in test mode, so worktrees can run browser suites side by side", () => {
    expect(appHostsForMode(ENVIRONMENT.TEST)).toStrictEqual(
      [3000, 3020, 3021, 3022, 3023, 3024, 3025, 3026, 3027, 3028, 3029].flatMap((port) => [
        `localhost:${String(port)}`,
        `127.0.0.1:${String(port)}`,
      ]),
    )
  })

  it.each(["127.0.0.1:3019", "127.0.0.1:3030", "0.0.0.0:3027"])("does not trust %s in test mode", (host) => {
    expect(appHostsForMode(ENVIRONMENT.TEST)).not.toContain(host)
  })

  it("returns a fresh list each time so callers can extend it", () => {
    expect(appHostsForMode(ENVIRONMENT.TEST)).not.toBe(appHostsForMode(ENVIRONMENT.TEST))
  })
})

describe("request hosts by build mode", () => {
  it("adds the preview Worker's pull request aliases to the preview build's hosts, and nothing to any other build", () => {
    expect(requestHostsForMode(ENVIRONMENT.PREVIEW)).toStrictEqual([APP_PREVIEW_DOMAIN, PREVIEW_ALIAS_HOST_PATTERN])

    for (const mode of [ENVIRONMENT.PRODUCTION, ENVIRONMENT.TEST, ENVIRONMENT.DEVELOPMENT]) {
      expect(requestHostsForMode(mode)).toStrictEqual(appHostsForMode(mode))
    }
  })

  it.each([PULL_REQUEST_PREVIEW, PULL_REQUEST_PREVIEW.toUpperCase(), APP_PREVIEW_DOMAIN])("accepts %s in the preview build", (host) => {
    expect(isRequestHost({ host, mode: ENVIRONMENT.PREVIEW })).toBe(true)
  })

  it.each([
    `${APP_SLUG}-preview.${APP_WORKERS_DEV_DOMAIN}`,
    `pr-577.evil-${APP_SLUG}-preview.${APP_WORKERS_DEV_DOMAIN}`,
    `pr-577-${APP_SLUG}-preview.another.workers.dev`,
    `${PULL_REQUEST_PREVIEW}.example.test`,
    `pr--${APP_SLUG}-preview.${APP_WORKERS_DEV_DOMAIN}`,
  ])("refuses %s in the preview build", (host) => {
    expect(isRequestHost({ host, mode: ENVIRONMENT.PREVIEW })).toBe(false)
  })

  it.each([ENVIRONMENT.PRODUCTION, ENVIRONMENT.TEST])("refuses a pull request preview in the %s build", (mode) => {
    expect(isRequestHost({ host: PULL_REQUEST_PREVIEW, mode })).toBe(false)
  })

  it("accepts the production domain only in production", () => {
    expect(isRequestHost({ host: APP_DOMAIN, mode: ENVIRONMENT.PRODUCTION })).toBe(true)
    expect(isRequestHost({ host: APP_DOMAIN, mode: ENVIRONMENT.PREVIEW })).toBe(false)
  })
})

describe("local build modes", () => {
  it.each([ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.TEST])("treats %s as local", (mode) => {
    expect(isLocalMode(mode)).toBe(true)
  })

  it.each([ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION, "unknown"])("treats %s as deployed", (mode) => {
    expect(isLocalMode(mode)).toBe(false)
  })
})

describe("the origin a person opens the site on", () => {
  it("is the local development server, or the domain of the deployed environment over HTTPS", () => {
    expect(SITE_ORIGINS).toStrictEqual({
      [ENVIRONMENT.DEVELOPMENT]: "http://localhost:3000",
      [ENVIRONMENT.PREVIEW]: `https://${APP_PREVIEW_DOMAIN}`,
      [ENVIRONMENT.PRODUCTION]: `https://${APP_DOMAIN}`,
    })
  })

  it.each([ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION] as const)("is on a host the app trusts in %s", (mode) => {
    expect(appHostsForMode(mode)).toContain(new URL(SITE_ORIGINS[mode]).host)
  })
})
