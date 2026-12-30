import { env } from "cloudflare:workers"

import { API_LIMIT } from "@saasyland/stack/api"
import { gzipSync } from "node:zlib"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { TIME } from "~/src/modules/_core/constants/time"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { SIGNED_BUNDLE_PATH, bundleObjectKey, signBundle } from "~/src/modules/license/license.bundles"
import { LICENSE } from "~/src/modules/license/license.constants"
import { serveBundle } from "~/src/modules/license/license.delivery"

import { jsonFileText } from "~/src/lib/encoding/json-file"
import { changedSignature } from "~/src/lib/testing/lib/changed-signature"
import { present } from "~/src/lib/testing/lib/present"

const HOST = "saasyland.test"
const VERSION = "0.1.0"
const OTHER_VERSION = "0.2.0"
const NOW = new Date("2026-11-15T10:00:00.000Z")
const ARCHIVE = gzipSync(jsonFileText({ schemaVersion: 1, version: VERSION }))

const signedUrl = async (version = VERSION): Promise<string> => {
  const { url } = await signBundle({ host: HOST, now: Date.now(), secret: env.AUTH_SECRET, version })

  return url
}

const download = async ({ init, version = VERSION }: { readonly init?: RequestInit; readonly version?: string } = {}): Promise<Response> =>
  serveBundle({ request: new Request(await signedUrl(version), init) })

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
  await env.BUNDLES.put(bundleObjectKey(VERSION), ARCHIVE)
})

describe(serveBundle, () => {
  it("streams the signed release's archive as gzip that no cache keeps", async () => {
    const stored = await env.BUNDLES.head(bundleObjectKey(VERSION))
    const response = await download()

    expect(response.status).toBe(HTTP.STATUS.OK)
    expect(new Uint8Array(await response.arrayBuffer())).toStrictEqual(new Uint8Array(ARCHIVE))
    expect(Object.fromEntries(response.headers)).toMatchObject({
      "cache-control": "private, no-store",
      "content-length": String(ARCHIVE.byteLength),
      "content-type": LICENSE.BUNDLE.CONTENT_TYPE,
      etag: present(stored).httpEtag,
    })
  })

  it("answers HEAD with the archive's headers and no body", async () => {
    const get = vi.spyOn(env.BUNDLES, "get")

    const response = await download({ init: { method: "HEAD" } })

    expect(response.status).toBe(HTTP.STATUS.OK)
    expect(response.headers.get("content-length")).toBe(String(ARCHIVE.byteLength))
    await expect(response.text()).resolves.toBe("")
    expect(get).not.toHaveBeenCalled()
  })

  it("serves the URL until it expires and refuses it from then on", async () => {
    const url = await signedUrl()
    const expiresAt = NOW.getTime() + API_LIMIT.BUNDLE_URL_TTL_SECONDS * TIME.MILLISECONDS_PER_SECOND

    vi.setSystemTime(expiresAt - 1)
    const lastMoment = await serveBundle({ request: new Request(url) })
    vi.setSystemTime(expiresAt)
    const expired = await serveBundle({ request: new Request(url) })

    expect(lastMoment.status).toBe(HTTP.STATUS.OK)
    expect(expired.status).toBe(HTTP.STATUS.FORBIDDEN)
  })

  it("refuses a URL whose signature was changed or signed for another release", async () => {
    const url = new URL(await signedUrl())
    const { expiry, signature } = testingZodSchemas.signedClaim.parse(SIGNED_BUNDLE_PATH.exec(url)?.pathname.groups)
    const changed = changedSignature(signature)
    await env.BUNDLES.put(bundleObjectKey(OTHER_VERSION), ARCHIVE)

    const responses = await Promise.all(
      [
        `${STATIC_FILES.PATH_PREFIX.BUNDLE}/${expiry}.${changed}/${bundleObjectKey(VERSION)}`,
        `${STATIC_FILES.PATH_PREFIX.BUNDLE}/${expiry}.${signature}/${bundleObjectKey(OTHER_VERSION)}`,
      ].map((pathname) => serveBundle({ request: new Request(new URL(pathname, url)) })),
    )

    expect(responses.map(({ status }) => status)).toStrictEqual([HTTP.STATUS.FORBIDDEN, HTTP.STATUS.FORBIDDEN])
  })

  it.each([
    ["no signature", `${STATIC_FILES.PATH_PREFIX.BUNDLE}/${VERSION}${LICENSE.BUNDLE.ARCHIVE_EXTENSION}`],
    [
      "a version that is not a release",
      `${STATIC_FILES.PATH_PREFIX.BUNDLE}/mabc12.${"0".repeat(64)}/latest${LICENSE.BUNDLE.ARCHIVE_EXTENSION}`,
    ],
    ["another file", `${STATIC_FILES.PATH_PREFIX.BUNDLE}/mabc12.${"0".repeat(64)}/${VERSION}.zip`],
  ])("answers a path with %s with 404", async (_case, pathname) => {
    const response = await serveBundle({ request: new Request(new URL(pathname, `https://${HOST}`)) })

    expect(response.status).toBe(HTTP.STATUS.NOT_FOUND)
  })

  it("answers 404 when the signed release has no archive in the bucket", async () => {
    await env.BUNDLES.delete(bundleObjectKey(VERSION))

    const responses = await Promise.all([download(), download({ init: { method: "HEAD" } })])

    expect(responses.map(({ status }) => status)).toStrictEqual([HTTP.STATUS.NOT_FOUND, HTTP.STATUS.NOT_FOUND])
  })
})
