import { describe, expect, it } from "vite-plus/test"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { SESSION_LIFETIME } from "~/src/modules/session/session.constants"
import { capSessionExpiry, sessionDevice } from "~/src/modules/session/session.utils"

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

  it.each([null, undefined])("knows nothing about a session without a user agent (%s)", (userAgent) => {
    expect(sessionDevice({ userAgent })).toStrictEqual({ browser: undefined, isMobile: false, os: undefined })
  })
})

describe("capSessionExpiry", () => {
  const CREATED_AT = new Date("2026-11-01T00:00:00.000Z")
  const ABSOLUTE_END = new Date(CREATED_AT.getTime() + SESSION_LIFETIME.ABSOLUTE_SECONDS * MILLISECONDS_PER_SECOND)

  it("keeps a refresh that ends before the session's absolute lifetime", () => {
    const data = { expiresAt: new Date(ABSOLUTE_END.getTime() - MILLISECONDS_PER_SECOND) }

    expect(capSessionExpiry({ data, session: { createdAt: CREATED_AT } })).toBe(data)
  })

  it("ends a refresh at the session's absolute lifetime", () => {
    const data = { expiresAt: new Date(ABSOLUTE_END.getTime() + MILLISECONDS_PER_SECOND), updatedAt: CREATED_AT }

    expect(capSessionExpiry({ data, session: { createdAt: CREATED_AT } })).toStrictEqual({ expiresAt: ABSOLUTE_END, updatedAt: CREATED_AT })
  })

  it.each([
    { data: { country: "PL" }, session: { createdAt: CREATED_AT }, when: "an update that sets no expiry" },
    { data: { expiresAt: ABSOLUTE_END }, session: undefined, when: "an update outside a request that holds the session" },
  ])("leaves $when unchanged", ({ data, session }) => {
    expect(capSessionExpiry({ data, session })).toBe(data)
  })
})
