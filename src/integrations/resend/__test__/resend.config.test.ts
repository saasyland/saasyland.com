import { env } from "cloudflare:workers"

import { afterEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test"

import { resendClient } from "~/src/integrations/resend/resend.config"

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("resendClient", () => {
  it("builds a new client with the API key each time an email is sent", () => {
    const client = resendClient()

    expect(client.key).toBe(env.RESEND_API_KEY)
    expect(client.emails).toHaveProperty("send")
    expect(resendClient()).not.toBe(client)
  })

  it("reads the API key only when a client is built, so it loads without one and asks for one then", () => {
    const { RESEND_API_KEY } = env
    onTestFinished(() => {
      Object.assign(env, { RESEND_API_KEY })
    })
    Object.assign(env, { RESEND_API_KEY: "" })
    vi.stubEnv("RESEND_API_KEY", "")

    expect(() => resendClient()).toThrow(/API key/u)
  })
})
