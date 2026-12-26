import { assert, expect, it } from "vite-plus/test"

import { createNonce } from "~/src/integrations/cloudflare-workers/workers.content-security-policy"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { Route as ApiRoute } from "~/src/routes/api/index"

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
    pathname: "/api",
    request: new Request("https://example.com/api/"),
  })
  assert(response instanceof Response)

  expect(response.status).toBe(HTTP_STATUS.OK)
  await expect(response.json()).resolves.toStrictEqual({ runtime: "cloudflare-workers" })
})
