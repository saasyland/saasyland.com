import { env } from "cloudflare:workers"

import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { GITHUB } from "~/src/integrations/github/github.constants"
import { getStarCount, starCountQuery, starCountStaleTime } from "~/src/integrations/github/github.star-query"
import { refreshStarCount } from "~/src/integrations/github/github.stars"
import { retryTransientFailures } from "~/src/integrations/tanstack-query/query.retry"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"

import { cacheValue } from "~/src/lib/testing/lib/cached-value"
import { present } from "~/src/lib/testing/lib/present"

const CACHE_KEY = "github:saasyland/saasyland.com:stars"

const storeCount = (stored: number | object | string): Promise<void> => cacheValue({ key: CACHE_KEY, value: stored })

describe(refreshStarCount, () => {
  it("reuses the count in KV without fetching GitHub, however long ago the scheduled refresh wrote it", async () => {
    await storeCount({ count: 123 })
    const fetch = vi.spyOn(globalThis, "fetch")

    await expect(new QueryClient().query(starCountQuery)).resolves.toBe(123)
    expect(fetch).not.toHaveBeenCalled()
  })

  it("answers a request on an empty cache from KV alone, with an answer the query does not retry, and asks GitHub nothing and writes nothing", async () => {
    await env.CACHE.delete(CACHE_KEY)
    const fetch = vi.spyOn(globalThis, "fetch")
    const put = vi.spyOn(env.CACHE, "put")
    const client = new QueryClient({ defaultOptions: { queries: { retry: retryTransientFailures } } })

    await expect(client.query(starCountQuery)).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND.code })
    expect(fetch).not.toHaveBeenCalled()
    expect(put).not.toHaveBeenCalled()
  })

  it("reuses the TanStack Query cache, so a second read does not reach KV", async () => {
    await storeCount({ count: 456 })
    const get = vi.spyOn(env.CACHE, "get")
    const client = new QueryClient()

    await expect(client.query(starCountQuery)).resolves.toBe(456)
    await expect(client.query(starCountQuery)).resolves.toBe(456)
    expect(get).toHaveBeenCalledOnce()
  })

  it("asks GitHub with the OAuth app's credentials and a timeout at the scheduled refresh, and writes the count without an expiration", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ stargazers_count: 456 }))
    const put = vi.spyOn(env.CACHE, "put")

    await refreshStarCount()

    expect(put).toHaveBeenCalledExactlyOnceWith(CACHE_KEY, '{"count":456}')

    const [url, init] = present(fetch.mock.lastCall)
    const clientCredentials = `${env.AUTH_GITHUB_CLIENT_ID}:${env.AUTH_GITHUB_CLIENT_SECRET}`

    expect(url).toBe(`${GITHUB.API.ORIGIN}${GITHUB.API.REPOSITORY_PATH}`)
    expect(init?.headers).toStrictEqual({ ...GITHUB.API.HEADERS, authorization: `Basic ${btoa(clientCredentials)}` })
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it("writes the count the scheduled refresh fetches, and the next request reads it without calling GitHub", async () => {
    await storeCount({ count: 455 })
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ stargazers_count: 456 }))

    await refreshStarCount()

    await expect(getStarCount()).resolves.toBe(456)
    expect(fetch).toHaveBeenCalledOnce()
  })

  it.each([
    { name: "rate limited", response: () => Promise.resolve(new Response(undefined, { status: HTTP.STATUS.TOO_MANY_REQUESTS })) },
    { name: "unavailable", response: () => Promise.resolve(new Response(undefined, { status: HTTP.STATUS.SERVICE_UNAVAILABLE })) },
    { name: "offline", response: () => Promise.reject(new Error("offline")) },
    { name: "invalid data", response: () => Promise.resolve(Response.json({ stargazers_count: -1 })) },
  ])("keeps the last verified count when GitHub is $name at the scheduled refresh", async ({ response }) => {
    const cached = { count: 456 }
    await storeCount(cached)
    vi.spyOn(globalThis, "fetch").mockImplementation(response)
    const put = vi.spyOn(env.CACHE, "put")

    await expect(refreshStarCount()).rejects.toBeInstanceOf(Error)
    await expect(getStarCount()).resolves.toBe(456)
    await expect(env.CACHE.get(CACHE_KEY, "json")).resolves.toStrictEqual(cached)
    expect(put).not.toHaveBeenCalled()
  })

  it.each([null, 10, {}, { stargazers_count: "wrong" }, { stargazers_count: -1 }, { stargazers_count: 1.5 }])(
    "does not cache invalid upstream data as a count at the scheduled refresh: %j",
    async (payload) => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(payload))
      const put = vi.spyOn(env.CACHE, "put")

      await expect(refreshStarCount()).rejects.toBeInstanceOf(zod.ZodError)
      expect(put).not.toHaveBeenCalled()
    },
  )

  it.each([
    { cached: "invalid" },
    { cached: 455 },
    { cached: -1 },
    { cached: 1.5 },
    { cached: {} },
    { cached: [] },
    { cached: { count: "456" } },
    { cached: { count: -1 } },
  ])("answers an invalid cached count as no count, without asking GitHub: $cached", async ({ cached }) => {
    await storeCount(cached)
    const fetch = vi.spyOn(globalThis, "fetch")

    await expect(getStarCount()).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND.code })
    expect(fetch).not.toHaveBeenCalled()
  })

  it("rejects a scheduled refresh whose KV write fails, so the scheduled handler reports it", async () => {
    const failure = new Error("Cache unavailable")
    vi.spyOn(env.CACHE, "put").mockRejectedValue(failure)
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ stargazers_count: 456 }))

    await expect(refreshStarCount()).rejects.toBe(failure)
  })

  it("preserves zero from GitHub and the cache", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ stargazers_count: 0 }))

    await refreshStarCount()

    await expect(getStarCount()).resolves.toBe(0)
  })

  it("lets the star count go stale after STAR_COUNT.REFRESH_AFTER_MS in a deployed build, and never in the test build, whose GitHub double answers one fixed count", () => {
    expect(starCountStaleTime(ENVIRONMENT.NAME.PRODUCTION)).toBe(STAR_COUNT.REFRESH_AFTER_MS)
    expect(starCountStaleTime(ENVIRONMENT.NAME.DEVELOPMENT)).toBe(STAR_COUNT.REFRESH_AFTER_MS)
    expect(starCountStaleTime(ENVIRONMENT.NAME.TEST)).toBe(Infinity)
    expect(starCountQuery.staleTime).toBe(starCountStaleTime(import.meta.env.MODE))
  })
})
