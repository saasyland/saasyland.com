import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

import { trustedRequestOrigin } from "~/src/lib/http/request-origin"

import { APP_DOMAIN, APP_PREVIEW_DOMAIN, APP_SLUG, APP_URL, APP_WORKERS_DEV_DOMAIN } from "~/src/presentation/branding"

const PULL_REQUEST_PREVIEW = `https://pr-577-${APP_SLUG}-preview.${APP_WORKERS_DEV_DOMAIN}`

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

describe("trusted request origin", () => {
  it.each([
    { mode: ENVIRONMENT.NAME.PRODUCTION, origin: APP_URL },
    { mode: ENVIRONMENT.NAME.PREVIEW, origin: `https://${APP_PREVIEW_DOMAIN}` },
    { mode: ENVIRONMENT.NAME.PREVIEW, origin: PULL_REQUEST_PREVIEW },
    { mode: ENVIRONMENT.NAME.DEVELOPMENT, origin: "http://localhost:3000" },
    { mode: ENVIRONMENT.NAME.DEVELOPMENT, origin: "http://127.0.0.1:3000" },
    { mode: ENVIRONMENT.NAME.TEST, origin: "http://127.0.0.1:3020" },
    { mode: ENVIRONMENT.NAME.TEST, origin: "http://localhost:3029" },
  ])("accepts $origin, a host the $mode build trusts", ({ mode, origin }) => {
    vi.stubEnv("MODE", mode)
    vi.mocked(getRequest).mockReturnValue(new Request(`${origin}/_serverFn/request?unrelated=value`))

    expect(trustedRequestOrigin()).toBe(origin)
  })

  it.each([
    { mode: ENVIRONMENT.NAME.PRODUCTION, origin: `https://${APP_PREVIEW_DOMAIN}` },
    { mode: ENVIRONMENT.NAME.PRODUCTION, origin: `http://${APP_DOMAIN}` },
    { mode: ENVIRONMENT.NAME.PRODUCTION, origin: "http://localhost:3000" },
    { mode: ENVIRONMENT.NAME.PRODUCTION, origin: `${APP_URL}.example.test` },
    { mode: ENVIRONMENT.NAME.PREVIEW, origin: `https://${APP_SLUG}-preview.account.workers.dev` },
    { mode: ENVIRONMENT.NAME.PREVIEW, origin: `https://${APP_SLUG}-preview.${APP_WORKERS_DEV_DOMAIN}` },
    { mode: ENVIRONMENT.NAME.PRODUCTION, origin: PULL_REQUEST_PREVIEW },
    { mode: ENVIRONMENT.NAME.DEVELOPMENT, origin: "http://127.0.0.1:3020" },
    { mode: ENVIRONMENT.NAME.DEVELOPMENT, origin: "https://example.test" },
    { mode: ENVIRONMENT.NAME.TEST, origin: "ftp://localhost:3000" },
    { mode: ENVIRONMENT.NAME.TEST, origin: "http://127.0.0.1:3030" },
  ])("rejects $origin in the $mode build", ({ mode, origin }) => {
    vi.stubEnv("MODE", mode)
    vi.mocked(getRequest).mockReturnValue(new Request(origin))

    expect(() => trustedRequestOrigin()).toThrow(ERROR_CODES.FORBIDDEN)
  })

  it("ignores attacker-controlled origin and forwarding headers", () => {
    vi.mocked(getRequest).mockReturnValue(
      new Request("http://localhost:3000/_serverFn/request", {
        headers: {
          host: "attacker.example",
          origin: "https://attacker.example",
          "x-forwarded-host": "attacker.example",
          "x-forwarded-proto": "https",
        },
      }),
    )

    expect(trustedRequestOrigin()).toBe("http://localhost:3000")
  })
})
