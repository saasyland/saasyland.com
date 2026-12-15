import { describe, expect, it, vi } from "vite-plus/test"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { PERSONAL_CACHE_CONTROL } from "~/src/data/static-files"

import { startInstance } from "~/src/start"

const APP_ORIGIN = "https://saasyland.test"
const SERVER_FUNCTION_PATH = "/_serverFn/abc"
const PASSED = new Response("passed")

const run = async ({
  handlerType = "serverFn",
  headers = {},
}: {
  handlerType?: "router" | "serverFn"
  headers?: Record<string, string>
}) => {
  const { requestMiddleware } = await startInstance.getOptions()
  const server = requestMiddleware?.[0]?.options.server
  if (!server) {
    throw new Error("src/start.ts registers no request middleware")
  }
  const next = vi.fn(() => PASSED)
  const request = new Request(`${APP_ORIGIN}${SERVER_FUNCTION_PATH}`, { headers, method: "POST" })
  const context = { context: { nonce: "nonce" }, handlerType, next, pathname: SERVER_FUNCTION_PATH, request }
  const response: unknown = await Reflect.apply(server, undefined, [context])

  return { next, response }
}

describe("server function requests", () => {
  it.each([{ "Sec-Fetch-Site": "same-origin" }, { Origin: APP_ORIGIN }, { Referer: `${APP_ORIGIN}/app/settings` }])(
    "pass when the browser says they come from this origin: %j",
    async (headers) => {
      const { next, response } = await run({ headers })

      expect(next).toHaveBeenCalledOnce()
      expect(response).toBe(PASSED)
    },
  )

  it.each([
    { "Sec-Fetch-Site": "same-site" },
    { "Sec-Fetch-Site": "cross-site" },
    { Origin: "https://evil.saasyland.test" },
    { Referer: "https://evil.example/page" },
    {},
  ])("are refused from anywhere else, a sibling subdomain included: %j", async (headers) => {
    const { next, response } = await run({ headers })

    expect(next).not.toHaveBeenCalled()
    expect(response).toBeInstanceOf(Response)
    expect(response).toMatchObject({ status: HTTP_STATUS.FORBIDDEN })
  })

  it("leaves page, API and webhook requests to their own checks", async () => {
    const { next, response } = await run({ handlerType: "router", headers: { "Sec-Fetch-Site": "cross-site" } })

    expect(next).toHaveBeenCalledOnce()
    expect(response).toBe(PASSED)
  })
})

const answer = async (handlerType: "router" | "serverFn") => {
  const { requestMiddleware } = await startInstance.getOptions()
  const server = requestMiddleware?.[1]?.options.server
  if (!server) {
    throw new Error("src/start.ts registers no second request middleware")
  }
  const response = new Response("answer", { headers: { "Cache-Control": "public, max-age=60" } })
  const next = vi.fn(() => ({ context: {}, pathname: SERVER_FUNCTION_PATH, request: new Request(APP_ORIGIN), response }))
  const context = { context: { nonce: "nonce" }, handlerType, next, pathname: SERVER_FUNCTION_PATH, request: new Request(APP_ORIGIN) }
  await Reflect.apply(server, undefined, [context])

  return response.headers.get("cache-control")
}

describe("server function answers", () => {
  it("are private and never stored, because they read the session", async () => {
    expect(await answer("serverFn")).toBe(PERSONAL_CACHE_CONTROL)
  })

  it("leave pages to the Worker's own cache headers", async () => {
    expect(await answer("router")).toBe("public, max-age=60")
  })
})
