import { API_LIMIT } from "@saasyland/stack/api"
import { describe, expect, it } from "vite-plus/test"

import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { TIME } from "~/src/modules/_core/constants/time"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { SIGNED_BUNDLE_PATH, bundleObjectKey, signBundle, verifyBundle } from "~/src/modules/license/license.bundles"
import { LICENSE } from "~/src/modules/license/license.constants"
import { createPlayback } from "~/src/modules/video/video.playback"

import { changedSignature } from "~/src/lib/testing/lib/changed-signature"

const SECRET = "a-test-secret-that-is-long-enough"
const HOST = "saasyland.test"
const VERSION = "0.1.0-beta.2"
const NOW = Date.parse("2026-11-15T10:20:30.456Z")
const ISSUED_SECOND = Date.parse("2026-11-15T10:20:30.000Z")
const PLAYBACK_GRANT = /^\/media\/(?<expiry>[\da-z]+)\.(?<signature>[\da-f]{64})\//u

const signedClaim = async (now = NOW) => {
  const signed = await signBundle({ host: HOST, now, secret: SECRET, version: VERSION })
  const claim = testingZodSchemas.signedClaim.parse(SIGNED_BUNDLE_PATH.exec(signed.url)?.pathname.groups)

  return { ...claim, signed }
}

describe("bundle URLs", () => {
  it("keys each release's archive by its version", () => {
    expect(bundleObjectKey(VERSION)).toBe(`${VERSION}${LICENSE.BUNDLE.ARCHIVE_EXTENSION}`)
  })

  it("signs an HTTPS URL to the release's archive on the host that answered, which expires one TTL after the second it was issued", async () => {
    const { signed } = await signedClaim()
    const url = new URL(signed.url)

    expect(url.protocol).toBe("https:")
    expect(url.host).toBe(HOST)
    expect(url.pathname.startsWith(`${STATIC_FILES.PATH_PREFIX.BUNDLE}/`)).toBe(true)
    expect(url.pathname.endsWith(`/${bundleObjectKey(VERSION)}`)).toBe(true)
    expect(SIGNED_BUNDLE_PATH.exec(url)?.pathname.groups["version"]).toBe(VERSION)
    expect(Date.parse(signed.expiresAt)).toBe(ISSUED_SECOND + API_LIMIT.BUNDLE_URL_TTL_SECONDS * TIME.MILLISECONDS_PER_SECOND)
  })

  it("accepts its own signature until the URL expires", async () => {
    const { expiry, signature, signed } = await signedClaim()
    const expiresAt = Date.parse(signed.expiresAt)

    await expect(verifyBundle({ expiry, now: NOW, secret: SECRET, signature, version: VERSION })).resolves.toBe(true)
    await expect(verifyBundle({ expiry, now: expiresAt - 1, secret: SECRET, signature, version: VERSION })).resolves.toBe(true)
    await expect(verifyBundle({ expiry, now: expiresAt, secret: SECRET, signature, version: VERSION })).resolves.toBe(false)
  })

  it("rejects another version, another secret, a later expiry or a changed signature", async () => {
    const { expiry, signature } = await signedClaim()
    const laterExpiry = (Number.parseInt(expiry, 36) + API_LIMIT.BUNDLE_URL_TTL_SECONDS).toString(36)
    const changed = changedSignature(signature)

    await expect(verifyBundle({ expiry, now: NOW, secret: SECRET, signature, version: "0.1.0" })).resolves.toBe(false)
    await expect(verifyBundle({ expiry, now: NOW, secret: "another-secret", signature, version: VERSION })).resolves.toBe(false)
    await expect(verifyBundle({ expiry: laterExpiry, now: NOW, secret: SECRET, signature, version: VERSION })).resolves.toBe(false)
    await expect(verifyBundle({ expiry, now: NOW, secret: SECRET, signature: changed, version: VERSION })).resolves.toBe(false)
  })

  it("signs with a key of its own, so a video playback signature never opens a bundle", async () => {
    const playback = await createPlayback({ now: NOW, secret: SECRET, video: { captionLocales: [], id: VERSION } })
    const claim = testingZodSchemas.signedClaim.parse(PLAYBACK_GRANT.exec(playback.src)?.groups)

    await expect(verifyBundle({ ...claim, now: NOW, secret: SECRET, version: VERSION })).resolves.toBe(false)
  })
})
