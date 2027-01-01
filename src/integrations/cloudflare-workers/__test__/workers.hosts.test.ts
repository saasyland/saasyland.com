import { describe, expect, it } from "vite-plus/test"

import {
  appHostsForMode,
  isLocalMode,
  isRequestHost,
  requestHostsForMode,
  siteOriginForMode,
} from "~/src/integrations/cloudflare-workers/workers.hosts"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

import { APP_DOMAIN, APP_PREVIEW_DOMAIN, APP_SLUG, APP_WORKERS_DEV_DOMAIN } from "~/src/presentation/branding"

const PULL_REQUEST_PREVIEW = `pr-577-${APP_SLUG}-preview.${APP_WORKERS_DEV_DOMAIN}`

describe("deployment hosts by build mode", () => {
  it("trusts only the production domain of the branding in production", () => {
    expect(appHostsForMode(ENVIRONMENT.NAME.PRODUCTION)).toStrictEqual([APP_DOMAIN])
  })

  it("trusts only the preview domain of the branding in preview", () => {
    expect(appHostsForMode(ENVIRONMENT.NAME.PREVIEW)).toStrictEqual([APP_PREVIEW_DOMAIN])
  })

  it.each([ENVIRONMENT.NAME.DEVELOPMENT, "unknown"])("falls back to the loopback hosts in %s mode", (mode) => {
    expect(appHostsForMode(mode)).toStrictEqual(["localhost:3000", "127.0.0.1:3000"])
  })

  it("also trusts the test server ports in test mode, so worktrees can run browser suites side by side", () => {
    expect(appHostsForMode(ENVIRONMENT.NAME.TEST)).toStrictEqual(
      [3000, 3020, 3021, 3022, 3023, 3024, 3025, 3026, 3027, 3028, 3029].flatMap((port) => [`localhost:${port}`, `127.0.0.1:${port}`]),
    )
  })

  it.each(["127.0.0.1:3019", "127.0.0.1:3030", "0.0.0.0:3027"])("does not trust %s in test mode", (host) => {
    expect(appHostsForMode(ENVIRONMENT.NAME.TEST)).not.toContain(host)
  })

  it("returns a fresh list each time so callers can extend it", () => {
    expect(appHostsForMode(ENVIRONMENT.NAME.TEST)).not.toBe(appHostsForMode(ENVIRONMENT.NAME.TEST))
  })
})

describe("request hosts by build mode", () => {
  it("adds the preview Worker's pull request aliases to the preview build's hosts, and nothing to any other build", () => {
    expect(requestHostsForMode(ENVIRONMENT.NAME.PREVIEW)).toStrictEqual([APP_PREVIEW_DOMAIN, ENVIRONMENT.PREVIEW.ALIAS_HOST_PATTERN])

    for (const mode of [ENVIRONMENT.NAME.PRODUCTION, ENVIRONMENT.NAME.TEST, ENVIRONMENT.NAME.DEVELOPMENT]) {
      expect(requestHostsForMode(mode)).toStrictEqual(appHostsForMode(mode))
    }
  })

  it.each([PULL_REQUEST_PREVIEW, PULL_REQUEST_PREVIEW.toUpperCase(), APP_PREVIEW_DOMAIN])("accepts %s in the preview build", (host) => {
    expect(isRequestHost({ host, mode: ENVIRONMENT.NAME.PREVIEW })).toBe(true)
  })

  it.each([
    `${APP_SLUG}-preview.${APP_WORKERS_DEV_DOMAIN}`,
    `pr-577.evil-${APP_SLUG}-preview.${APP_WORKERS_DEV_DOMAIN}`,
    `pr-577-${APP_SLUG}-preview.another.workers.dev`,
    `${PULL_REQUEST_PREVIEW}.example.test`,
    `pr--${APP_SLUG}-preview.${APP_WORKERS_DEV_DOMAIN}`,
  ])("refuses %s in the preview build", (host) => {
    expect(isRequestHost({ host, mode: ENVIRONMENT.NAME.PREVIEW })).toBe(false)
  })

  it.each([ENVIRONMENT.NAME.PRODUCTION, ENVIRONMENT.NAME.TEST])("refuses a pull request preview in the %s build", (mode) => {
    expect(isRequestHost({ host: PULL_REQUEST_PREVIEW, mode })).toBe(false)
  })

  it("accepts the production domain only in production", () => {
    expect(isRequestHost({ host: APP_DOMAIN, mode: ENVIRONMENT.NAME.PRODUCTION })).toBe(true)
    expect(isRequestHost({ host: APP_DOMAIN, mode: ENVIRONMENT.NAME.PREVIEW })).toBe(false)
  })
})

describe("local build modes", () => {
  it.each([ENVIRONMENT.NAME.DEVELOPMENT, ENVIRONMENT.NAME.TEST])("treats %s as local", (mode) => {
    expect(isLocalMode(mode)).toBe(true)
  })

  it.each([ENVIRONMENT.NAME.PREVIEW, ENVIRONMENT.NAME.PRODUCTION, "unknown"])("treats %s as deployed", (mode) => {
    expect(isLocalMode(mode)).toBe(false)
  })
})

describe("the origin a person opens the site on", () => {
  it("is the local development server, or the domain of the deployed environment over HTTPS", () => {
    expect(ENVIRONMENT.SITE_ORIGINS).toStrictEqual({
      [ENVIRONMENT.NAME.DEVELOPMENT]: "http://localhost:3000",
      [ENVIRONMENT.NAME.PREVIEW]: `https://${APP_PREVIEW_DOMAIN}`,
      [ENVIRONMENT.NAME.PRODUCTION]: `https://${APP_DOMAIN}`,
      [ENVIRONMENT.NAME.TEST]: "http://127.0.0.1:3000",
    })
  })

  it.each(Object.values(ENVIRONMENT.NAME))("is on a host the app trusts in %s", (mode) => {
    expect(siteOriginForMode(mode)).toBe(ENVIRONMENT.SITE_ORIGINS[mode])
    expect(appHostsForMode(mode)).toContain(new URL(ENVIRONMENT.SITE_ORIGINS[mode]).host)
  })

  it("is the local development server in a mode without an address of its own", () => {
    expect(siteOriginForMode("storybook")).toBe(ENVIRONMENT.SITE_ORIGINS[ENVIRONMENT.NAME.DEVELOPMENT])
  })
})
