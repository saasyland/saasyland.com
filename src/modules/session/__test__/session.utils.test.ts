import { describe, expect, it } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"

import { awaitsConfirmation, sessionDevice } from "~/src/modules/session/session.utils"

describe("session device", () => {
  it.each([
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36",
      { browser: "Chrome", isMobile: false, os: "macOS" },
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0",
      { browser: "Edge", isMobile: false, os: "Windows" },
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0",
      { browser: "Firefox", isMobile: false, os: "Windows" },
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1",
      { browser: "Safari", isMobile: true, os: "iOS" },
    ],
    [
      "Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/142.0.0.0 Mobile/15E148 Safari/604.1",
      { browser: "Chrome", isMobile: true, os: "iPadOS" },
    ],
    [
      "Mozilla/5.0 (Linux; Android 15; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36",
      { browser: "Samsung Internet", isMobile: true, os: "Android" },
    ],
    [
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 OPR/124.0.0.0",
      { browser: "Opera", isMobile: false, os: "Linux" },
    ],
    [
      "Mozilla/5.0 (X11; CrOS x86_64 16181.61.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Vivaldi/7.6",
      { browser: "Vivaldi", isMobile: false, os: "ChromeOS" },
    ],
    ["curl/8.7.1", { browser: undefined, isMobile: false, os: undefined }],
    ["", { browser: undefined, isMobile: false, os: undefined }],
  ])("reads %s", (userAgent, device) => {
    expect(sessionDevice({ userAgent })).toStrictEqual(device)
  })

  it("knows nothing about a session without a user agent", () => {
    expect(sessionDevice({ userAgent: null })).toStrictEqual({ browser: undefined, isMobile: false, os: undefined })
  })
})

const confirmed = createAuthSessionFixture()
const unconfirmed = createAuthSessionFixture({ emailVerified: false })
const dataUpdatedAt = Date.now()

describe(awaitsConfirmation, () => {
  it("waits while the signed-in address is unconfirmed", () => {
    expect(awaitsConfirmation({ awaitsSignIn: false, state: { data: unconfirmed, dataUpdatedAt } })).toBe(true)
    expect(awaitsConfirmation({ awaitsSignIn: false, state: { data: confirmed, dataUpdatedAt } })).toBe(false)
  })

  it("waits for a signed-out visitor only where the page expects a sign-in", () => {
    expect(awaitsConfirmation({ awaitsSignIn: true, state: { data: null, dataUpdatedAt } })).toBe(true)
    expect(awaitsConfirmation({ awaitsSignIn: false, state: { data: null, dataUpdatedAt } })).toBe(false)
  })

  it("does not wait before the session is known", () => {
    expect(awaitsConfirmation({ awaitsSignIn: true, state: { data: undefined, dataUpdatedAt: 0 } })).toBe(false)
  })
})
