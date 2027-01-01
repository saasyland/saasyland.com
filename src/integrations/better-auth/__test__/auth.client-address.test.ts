import { describe, expect, it, vi } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { clientAddress } from "~/src/modules/rate-limit/rate-limit.middleware"

vi.mock(import("better-auth/api"), async (importOriginal) => ({ ...(await importOriginal()), getIP: () => null }))

describe("client address without a resolvable IP", () => {
  it("shares one unknown bucket instead of skipping the limit", () => {
    expect(clientAddress(new Headers({ [HTTP.HEADER.IP_ADDRESS]: "203.0.113.1" }))).toBe("unknown")
  })
})
