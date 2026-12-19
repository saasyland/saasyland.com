import { env } from "cloudflare:workers"

import { afterEach, expect, it, vi } from "vite-plus/test"

import { BUILD_FILES_PATH_PREFIX, MEDIA_PATH_PREFIX } from "~/src/platform/static-files"
import { createEdgeCache } from "~/src/platform/testing/mocks/cache"

import {
  BASE_CONTENT_SECURITY_POLICY,
  HTTPS_SECURITY_HEADERS,
  HTTP_METHOD,
  HTTP_STATUS,
  SECURITY_HEADER,
  SECURITY_HEADERS,
} from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"

import { STAR_COUNT_REFRESH_SCHEDULE } from "~/src/data/repository-stars"

import worker from "~/src/server"

const starCountRefresh = vi.hoisted(() => vi.fn<() => Promise<void>>())

vi.mock(import("~/src/integrations/github/github.stars"), async (importOriginal) => ({
  ...(await importOriginal()),
  refreshStarCount: starCountRefresh,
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
    fail: (error: Error) => vi.spyOn(env.MEDIA, "get").mockRejectedValueOnce(error),
    kind: "a request handler",
    path: `${MEDIA_PATH_PREFIX}/${COVER}`,
  },
  {
    fail: (error: Error) => vi.spyOn(env.ASSETS, "fetch").mockRejectedValueOnce(error),
    kind: "an immutable file",
    path: `${BUILD_FILES_PATH_PREFIX}app.js`,
  },
  {
    fail: (error: Error) => vi.spyOn(env.ASSETS, "fetch").mockRejectedValueOnce(error),
    kind: "a document",
    path: "/docs",
  },
])(
  "answers a failure of $kind with a 500 that carries the security headers, and logs it without the query string",
  async ({ fail, path }) => {
    createEdgeCache()
    const failure = new Error("The binding is unavailable")
    fail(failure)
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})

    const response = await worker.fetch(new Request(`https://localhost${path}?token=secret`), env)

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    expect(await response.json()).toStrictEqual({ error: ERROR_CODES.INTERNAL_ERROR })
    expect(headersOf(response)).toStrictEqual(EXPECTED_HEADERS)
    expect(logged).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ method: HTTP_METHOD.GET, path }), failure)
  },
)

it("logs a scheduled task that fails, with its schedule, instead of failing the whole invocation", async () => {
  const failure = new Error("GitHub is unavailable")
  starCountRefresh.mockRejectedValueOnce(failure)
  const logged = vi.spyOn(console, "error").mockImplementation(() => {})

  await expect(
    worker.scheduled({ cron: STAR_COUNT_REFRESH_SCHEDULE, noRetry: vi.fn<() => void>(), scheduledTime: Date.now() }),
  ).resolves.toBeUndefined()

  expect(logged).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ cron: STAR_COUNT_REFRESH_SCHEDULE }), failure)
})
