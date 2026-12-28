import { assert, describe, expect, it } from "vite-plus/test"

import { createNonce } from "~/src/integrations/cloudflare-workers/workers.content-security-policy"

import { HTTP } from "~/src/modules/_core/constants/http"

import { Route as ApiRoute } from "~/src/routes/api/index"

import { ROUTES } from "~/src/routes"

describe("the root of the API", () => {
  it("reports the Worker runtime through the API root", async () => {
    const handlers = ApiRoute.options.server?.handlers
    assert(typeof handlers === "object")
    assert(handlers.GET)
    const response = await handlers.GET({
      context: { nonce: createNonce() },

      next: () => {
        throw new Error("The handler answers the request itself")
      },

      params: {},
      pathname: ROUTES.API.INDEX,
      request: new Request("https://example.com/api/"),
    })
    assert(response instanceof Response)

    expect(response.status).toBe(HTTP.STATUS.OK)
    await expect(response.json()).resolves.toStrictEqual({ runtime: "cloudflare-workers" })
  })
})
