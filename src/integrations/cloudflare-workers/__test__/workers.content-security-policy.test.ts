import { describe, expect, it } from "vite-plus/test"

import { createNonce, documentPolicy } from "~/src/integrations/cloudflare-workers/workers.content-security-policy"
import { POLAR_SERVER, polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"

import { SECURITY_HEADER, SECURITY_HEADERS } from "~/src/modules/_core/constants/api"

const SAMPLE_SIZE = 50
const NONCE = "0123456789abcdef0123456789abcdef"

describe("documentPolicy", () => {
  it("allows the scripts that carry the nonce and the scripts they load, and keeps every directive of the base policy", () => {
    const policy = documentPolicy({ frameSources: [polarCheckoutOrigin(POLAR_SERVER.PRODUCTION)], nonce: NONCE })

    expect(policy).toBe(
      `script-src 'nonce-${NONCE}' 'strict-dynamic' 'unsafe-inline' https:; frame-src https://polar.sh; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`,
    )
    expect(policy.split("; ")).toStrictEqual(expect.arrayContaining(SECURITY_HEADERS[SECURITY_HEADER.CONTENT_SECURITY_POLICY].split("; ")))
  })

  it.each([
    { origin: "https://polar.sh", server: POLAR_SERVER.PRODUCTION },
    { origin: "https://sandbox.polar.sh", server: POLAR_SERVER.SANDBOX },
  ])("frames only the $server checkout of Polar, at $origin", ({ origin, server }) => {
    const frameSources = documentPolicy({ frameSources: [polarCheckoutOrigin(server)], nonce: NONCE })
      .split("; ")
      .filter((directive) => directive.startsWith("frame-src "))

    expect(frameSources).toStrictEqual([`frame-src ${origin}`])
  })
})

describe("createNonce", () => {
  it("returns 128 random bits as 32 hex characters", () => {
    expect(createNonce()).toMatch(/^[\da-f]{32}$/u)
  })

  it("returns a different nonce on every call", () => {
    expect(new Set(Array.from({ length: SAMPLE_SIZE }, createNonce)).size).toBe(SAMPLE_SIZE)
  })
})
