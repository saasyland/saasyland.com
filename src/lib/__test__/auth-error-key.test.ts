import { describe, expect, it } from "vite-plus/test"

import { AUTH_ERRORS } from "~/src/integrations/better-auth/auth.errors"

import { isAuthErrorKey } from "~/src/lib/auth-error-key"

describe("isAuthErrorKey", () => {
  it.each(Object.values(AUTH_ERRORS))("accepts the message key %s", (key) => {
    expect(isAuthErrorKey(key)).toBe(true)
  })

  it("refuses a missing key and a text that is not one", () => {
    expect(isAuthErrorKey()).toBe(false)
    expect(isAuthErrorKey("")).toBe(false)
    expect(isAuthErrorKey("INVALID_CODE")).toBe(false)
  })
})
