import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"

import { readCookie, serializeCookie } from "~/src/lib/http/cookie"

import { ROUTES } from "~/src/routes"

describe("the cookies of a request and a response", () => {
  it.each([undefined, null, "", "other=one", "broken", "=empty-key", "locale=%E0%A4%A"])(
    "ignores absent or invalid cookies: %s",
    (header) => {
      expect(readCookie({ header, name: "locale" })).toBeUndefined()
    },
  )

  it("decodes the matching cookie and ignores surrounding whitespace", () => {
    expect(readCookie({ header: "other=one; locale= pl%2DPL ; third=x", name: "locale" })).toBe(I18N.SUPPORTED_LOCALE.PL_PL)
  })

  it("serializes defaults in development", () => {
    vi.stubEnv("PROD", false)

    expect(serializeCookie({ name: "locale", value: "pl PL" })).toBe("locale=pl%20PL; Path=/; Max-Age=31536000; SameSite=Lax")
  })

  it("uses secure cookies by default in production", () => {
    vi.stubEnv("PROD", true)

    expect(serializeCookie({ name: "locale", value: I18N.SUPPORTED_LOCALE.PL_PL })).toContain("; Secure")
  })

  it("honors explicit cookie attributes", () => {
    expect(
      serializeCookie({
        name: "locale",
        options: { httpOnly: true, maxAge: 0, path: ROUTES.APP.INDEX, sameSite: HTTP.SAME_SITE.STRICT, secure: false },
        value: "x",
      }),
    ).toBe("locale=x; Path=/app; Max-Age=0; SameSite=Strict; HttpOnly")
  })

  it("requires Secure for SameSite=None even when explicitly disabled", () => {
    expect(serializeCookie({ name: "locale", options: { sameSite: HTTP.SAME_SITE.NONE, secure: false }, value: "x" })).toContain("; Secure")
  })
})
