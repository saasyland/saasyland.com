import { assert, describe, expect, it, vi } from "vite-plus/test"

import { auth } from "~/src/integrations/better-auth/auth.server"
import { createNonce } from "~/src/integrations/cloudflare-workers/workers.content-security-policy"

import { HTTP } from "~/src/modules/_core/constants/http"

import { Route as AuthRoute } from "~/src/routes/api/auth.$"

import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

const AUTH_SPLAT_PATH = `${ROUTES.API.AUTH.BASE}/$`

describe("API route forwarding", () => {
  it.each([ROUTES.API.AUTH.VERIFY_EMAIL, `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.GET_SESSION}`])(
    "routes %s to the Better Auth route file, whose path the router generator writes",
    (path) => {
      const [matchedRoutes] = getRouter().getMatchedRoutes(path)

      expect(matchedRoutes.at(-1)).toBe(AuthRoute)
      expect(AuthRoute.fullPath).toBe(AUTH_SPLAT_PATH)
    },
  )

  it.each([HTTP.METHOD.GET, HTTP.METHOD.POST] as const)("forwards auth %s requests and preserves the provider response", async (method) => {
    const request = new Request("https://example.com/api/auth/get-session", { method })
    const response = Response.json({ user: null }, { headers: { "set-cookie": "session=; Max-Age=0" } })
    vi.spyOn(auth, "handler").mockResolvedValue(response)

    const handlers = AuthRoute.options.server?.handlers
    assert(handlers, "Missing auth handlers")
    assert(typeof handlers !== "function", "The auth handlers are built per request")

    const handler = handlers[method]
    assert(typeof handler === "function", "Missing auth method")

    const result = await handler({
      context: { nonce: createNonce() },

      next: () => {
        throw new Error("Auth must return its own response")
      },

      params: { _splat: "get-session" },
      pathname: "/api/auth/$",
      request,
    })

    expect(result).toBe(response)
    expect(auth.handler).toHaveBeenLastCalledWith(request)
  })
})
