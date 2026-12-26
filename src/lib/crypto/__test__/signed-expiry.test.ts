import { describe, expect, it } from "vite-plus/test"

import { MILLISECONDS_PER_HOUR, MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import { isUnexpired, signedExpiry } from "~/src/lib/crypto/signed-expiry"

const NOW = Date.parse("2026-11-17T10:20:00.000Z")
const TTL_SECONDS = 7200

describe("signed expiry", () => {
  it("rounds the expiry up to the next whole hour after the time to live", () => {
    const expiresAt = Number.parseInt(signedExpiry({ now: NOW, ttlSeconds: TTL_SECONDS }), 36) * MILLISECONDS_PER_SECOND

    expect(expiresAt).toBe(Date.parse("2026-11-17T13:00:00.000Z"))
    expect(signedExpiry({ now: NOW + MILLISECONDS_PER_HOUR / 4, ttlSeconds: TTL_SECONDS })).toBe(
      signedExpiry({ now: NOW, ttlSeconds: TTL_SECONDS }),
    )
  })

  it("is live until the expiry and not after", () => {
    const expires = signedExpiry({ now: NOW, ttlSeconds: TTL_SECONDS })
    const expiresAt = Number.parseInt(expires, 36) * MILLISECONDS_PER_SECOND

    expect(isUnexpired({ expires, now: expiresAt - 1 })).toBe(true)
    expect(isUnexpired({ expires, now: expiresAt })).toBe(false)
  })
})
