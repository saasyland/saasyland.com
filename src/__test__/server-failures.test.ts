import { env } from "cloudflare:workers"

import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { SECURITY } from "~/src/modules/_core/constants/security"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { stubEdgeCache } from "~/src/lib/testing/mocks/cache"

import { ROUTES } from "~/src/routes"
import worker from "~/src/server"

const startHandler = vi.hoisted(() => vi.fn<(request: Request) => Promise<Response>>())

vi.mock(import("@tanstack/react-start/server"), async (importOriginal) => ({
  ...(await importOriginal()),
  createStartHandler: () => startHandler,
}))

const COVER = "covers/0195a2b4-6c8d-7e9f-8a0b-00000000c0c0/0195a2b4-6c8d-7e9f-8a0b-00000000c0e1.webp"

const EXPECTED_HEADERS = {
  ...SECURITY.HEADERS,
  ...SECURITY.HTTPS_HEADERS,
  [SECURITY.HEADER.CONTENT_SECURITY_POLICY]: SECURITY.HEADERS[SECURITY.HEADER.CONTENT_SECURITY_POLICY],
}

const headersOf = (response: Response): Record<string, string | null> =>
  Object.fromEntries(Object.keys(EXPECTED_HEADERS).map((name) => [name, response.headers.get(name)]))

describe("the Worker when a part of it fails", () => {
  it.each([
    {
      destination: "document",
      fail: (error: Error) => startHandler.mockRejectedValueOnce(error),
      kind: "a stored picture",
      path: `${STATIC_FILES.PATH_PREFIX.MEDIA}/${COVER}`,
    },
    {
      destination: "script",
      fail: (error: Error) => vi.spyOn(env.ASSETS, "fetch").mockRejectedValueOnce(error),
      kind: "an immutable file",
      path: `${STATIC_FILES.PATH_PREFIX.BUILD}app.js`,
    },
    {
      destination: "document",
      fail: (error: Error) => startHandler.mockRejectedValueOnce(error),
      kind: "an API request",
      path: `${ROUTES.API.INDEX}/unknown`,
    },
    {
      destination: "document",
      fail: (error: Error) => startHandler.mockRejectedValueOnce(error),
      kind: "a server function",
      path: "/_serverFn/unknown",
    },
  ])(
    "answers a failure of $kind with a JSON 500 that carries the security headers, and logs it without the query string",
    async ({ destination, fail, path }) => {
      stubEdgeCache()
      const failure = new Error("The binding is unavailable")
      fail(failure)
      const logged = vi.spyOn(console, "error").mockReturnValue()

      const response = await worker.fetch(
        new Request(`https://localhost${path}?token=secret`, { headers: { [HTTP.FETCH_METADATA.DEST]: destination } }),
      )

      expect(response.status).toBe(HTTP.STATUS.INTERNAL_SERVER_ERROR)
      await expect(response.json()).resolves.toStrictEqual({ error: ERROR_CODES.INTERNAL_ERROR.code })
      expect(headersOf(response)).toStrictEqual(EXPECTED_HEADERS)
      expect(logged).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ method: HTTP.METHOD.GET, path }), failure)
    },
  )

  it.each([
    {
      fail: (error: Error) => vi.spyOn(env.ASSETS, "fetch").mockRejectedValueOnce(error),
      kind: "a page that is prerendered",
      path: "/pl-PL/docs",
    },
    {
      fail: (error: Error) => startHandler.mockRejectedValueOnce(error),
      kind: "a page that TanStack Start renders",
      path: "/pl-PL/auth/sign-in",
    },
  ])(
    "answers a failure of $kind with a page in the language of the address, with the security headers, and logs it without the query string",
    async ({ fail, path }) => {
      const failure = new Error("The binding is unavailable")
      fail(failure)
      const logged = vi.spyOn(console, "error").mockReturnValue()

      const response = await worker.fetch(
        new Request(`https://localhost${path}?token=secret`, { headers: { [HTTP.FETCH_METADATA.DEST]: "document" } }),
      )

      expect(response.status).toBe(HTTP.STATUS.INTERNAL_SERVER_ERROR)
      expect(response.headers.get("Content-Type")).toBe(withUtf8Charset(HTTP.CONTENT_TYPE.HTML))
      await expect(response.text()).resolves.toContain(`<html lang="${I18N.SUPPORTED_LOCALE.PL_PL}">`)
      expect(headersOf(response)).toStrictEqual(EXPECTED_HEADERS)
      expect(logged).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ method: HTTP.METHOD.GET, path }), failure)
    },
  )

  it("answers a missing picture on a page with JSON, because no one reads it as a page", async () => {
    startHandler.mockRejectedValueOnce(new Error("The binding is unavailable"))
    vi.spyOn(console, "error").mockReturnValue()

    const response = await worker.fetch(
      new Request("https://localhost/images/missing.png", { headers: { [HTTP.FETCH_METADATA.DEST]: "image" } }),
    )

    await expect(response.json()).resolves.toStrictEqual({ error: ERROR_CODES.INTERNAL_ERROR.code })
  })
})
