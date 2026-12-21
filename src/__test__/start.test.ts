import { setResponseHeader } from "@tanstack/react-start/server"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { CACHE_CONTROL, CACHE_CONTROL_HEADER, HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { startInstance } from "~/src/start"

const APP_ORIGIN = "https://saasyland.test"
const SERVER_FUNCTION_PATH = "/_serverFn/abc"
const PASSED = new Response("passed")
const CSRF_CHECK = 0
const PRIVATE_REPLIES = 1

vi.mock(import("@tanstack/react-start/server"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, setResponseHeader: vi.fn<typeof actual.setResponseHeader>() }
})

beforeEach(() => {
  vi.mocked(setResponseHeader).mockReset()
})

const run = async ({
  handlerType = "serverFn",
  headers = {},
  middleware = CSRF_CHECK,
}: {
  readonly handlerType?: "router" | "serverFn"
  readonly headers?: Readonly<Record<string, string>>
  readonly middleware?: number
}) => {
  const { requestMiddleware } = await startInstance.getOptions()

  const server = requestMiddleware?.[middleware]?.options.server
  if (!server) {
    throw new Error("src/start.ts registers no request middleware")
  }

  const next = vi.fn<() => Response>(() => PASSED)
  const request = new Request(`${APP_ORIGIN}${SERVER_FUNCTION_PATH}`, { headers, method: HTTP_METHOD.POST })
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

describe("server function replies", () => {
  it("tell every cache not to store them, so a private answer stays with the browser that asked", async () => {
    const { next, response } = await run({ headers: { "Sec-Fetch-Site": "same-origin" }, middleware: PRIVATE_REPLIES })

    expect(setResponseHeader).toHaveBeenCalledExactlyOnceWith(CACHE_CONTROL_HEADER, CACHE_CONTROL.PRIVATE)
    expect(next).toHaveBeenCalledOnce()
    expect(response).toBe(PASSED)
  })

  it("leave the caching of pages, API routes and webhooks to them", async () => {
    const { next, response } = await run({ handlerType: "router", middleware: PRIVATE_REPLIES })

    expect(setResponseHeader).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledOnce()
    expect(response).toBe(PASSED)
  })
})
