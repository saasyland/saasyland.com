import { env } from "cloudflare:workers"

import { afterEach, expect, it, vi } from "vite-plus/test"

import { LOCALE } from "~/src/integrations/use-intl/i18n.config"

import {
  BASE_CONTENT_SECURITY_POLICY,
  CONTENT_TYPE,
  FETCH_METADATA,
  HTTPS_SECURITY_HEADERS,
  HTTP_METHOD,
  HTTP_STATUS,
  SECURITY_HEADER,
  SECURITY_HEADERS,
} from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { BUILD_FILES_PATH_PREFIX, MEDIA_PATH_PREFIX } from "~/src/modules/_core/constants/static-files"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { createEdgeCache } from "~/src/lib/testing/mocks/cache"

import { ROUTES } from "~/src/routes"
import worker from "~/src/server"

const startHandler = vi.hoisted(() => vi.fn<(request: Request) => Promise<Response>>())

vi.mock(import("@tanstack/react-start/server"), async (importOriginal) => ({
  ...(await importOriginal()),
  createStartHandler: () => startHandler,
}))

afterEach(() => {
  vi.restoreAllMocks()
})

const COVER = "covers/0195a2b4-6c8d-7e9f-8a0b-00000000c0c0/0195a2b4-6c8d-7e9f-8a0b-00000000c0e1.webp"

const EXPECTED_HEADERS = {
  ...SECURITY_HEADERS,
  ...HTTPS_SECURITY_HEADERS,
  [SECURITY_HEADER.CONTENT_SECURITY_POLICY]: BASE_CONTENT_SECURITY_POLICY,
}

const headersOf = (response: Response): Record<string, string | null> =>
  Object.fromEntries(Object.keys(EXPECTED_HEADERS).map((name) => [name, response.headers.get(name)]))

it.each([
  {
    destination: "document",
    fail: (error: Error) => startHandler.mockRejectedValueOnce(error),
    kind: "a stored picture",
    path: `${MEDIA_PATH_PREFIX}/${COVER}`,
  },
  {
    destination: "script",
    fail: (error: Error) => vi.spyOn(env.ASSETS, "fetch").mockRejectedValueOnce(error),
    kind: "an immutable file",
    path: `${BUILD_FILES_PATH_PREFIX}app.js`,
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
    createEdgeCache()
    const failure = new Error("The binding is unavailable")
    fail(failure)
    const logged = vi.spyOn(console, "error").mockReturnValue()

    const response = await worker.fetch(
      new Request(`https://localhost${path}?token=secret`, { headers: { [FETCH_METADATA.DEST]: destination } }),
    )

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    await expect(response.json()).resolves.toStrictEqual({ error: ERROR_CODES.INTERNAL_ERROR })
    expect(headersOf(response)).toStrictEqual(EXPECTED_HEADERS)
    expect(logged).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ method: HTTP_METHOD.GET, path }), failure)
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
      new Request(`https://localhost${path}?token=secret`, { headers: { [FETCH_METADATA.DEST]: "document" } }),
    )

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    expect(response.headers.get("Content-Type")).toBe(withUtf8Charset(CONTENT_TYPE.HTML))
    await expect(response.text()).resolves.toContain(`<html lang="${LOCALE.PL_PL}">`)
    expect(headersOf(response)).toStrictEqual(EXPECTED_HEADERS)
    expect(logged).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ method: HTTP_METHOD.GET, path }), failure)
  },
)

it("answers a missing picture on a page with JSON, because no one reads it as a page", async () => {
  startHandler.mockRejectedValueOnce(new Error("The binding is unavailable"))
  vi.spyOn(console, "error").mockReturnValue()

  const response = await worker.fetch(new Request("https://localhost/images/missing.png", { headers: { [FETCH_METADATA.DEST]: "image" } }))

  await expect(response.json()).resolves.toStrictEqual({ error: ERROR_CODES.INTERNAL_ERROR })
})
