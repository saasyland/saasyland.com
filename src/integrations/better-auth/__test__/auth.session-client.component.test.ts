import { describe, expect, it, vi } from "vite-plus/test"

import { hasSessionCookie } from "~/src/integrations/better-auth/auth.session"

import { writeCookie } from "~/src/lib/browser/write-cookie"

import { APP_SLUG } from "~/src/presentation/branding"

const SESSION_COOKIE = `${APP_SLUG}.session_token`

vi.mock(import("@tanstack/react-start"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    createIsomorphicFn: () => Object.assign(actual.createIsomorphicFn(), { server: () => actual.createIsomorphicFn() }),
  }
})

describe("the session cookie in the browser", () => {
  it("leaves the session cookie to the server in the browser, which never sees the real one", () => {
    writeCookie({ name: SESSION_COOKIE, value: "readable" })

    expect(hasSessionCookie()).toBe(false)
  })
})
