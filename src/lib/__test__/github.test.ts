import { env } from "cloudflare:workers"

import { QueryClient } from "@tanstack/react-query"
import { afterEach, expect, it, vi } from "vite-plus/test"

import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"

import { GITHUB_API_HEADERS, GITHUB_REPOSITORY_API_URL } from "~/src/data/github"
import { STAR_COUNT_REFRESH_AFTER_MS } from "~/src/data/repository-stars"

import { getStarCount, starCountQuery, starCountStaleTime } from "~/src/lib/github"

const CACHE_KEY = "github:saasyland/saasyland.com:stars"

afterEach(() => vi.restoreAllMocks())

it("reuses fresh public metadata from KV without fetching GitHub", async () => {
  await env.CACHE.put(CACHE_KEY, JSON.stringify({ count: 123, fetchedAt: Date.now() }))
  const fetch = vi.spyOn(globalThis, "fetch")

  expect(await new QueryClient().query(starCountQuery)).toBe(123)
  expect(fetch).not.toHaveBeenCalled()
})

it("persists a verified count without an expiration and reuses the TanStack Query cache", async () => {
  const now = Date.now()
  vi.spyOn(Date, "now").mockReturnValue(now)
  const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ stargazers_count: 456 }))
  const put = vi.spyOn(env.CACHE, "put")
  const get = vi.spyOn(env.CACHE, "get")
  const client = new QueryClient()

  expect(await client.query(starCountQuery)).toBe(456)
  expect(await client.query(starCountQuery)).toBe(456)
  expect(fetch).toHaveBeenCalledOnce()
  expect(get).toHaveBeenCalledOnce()
  expect(put).toHaveBeenCalledWith(CACHE_KEY, JSON.stringify({ count: 456, fetchedAt: now }))
  const [request] = fetch.mock.calls
  const clientCredentials = `${env.AUTH_GITHUB_CLIENT_ID}:${env.AUTH_GITHUB_CLIENT_SECRET}`
  expect(request?.[0]).toBe(GITHUB_REPOSITORY_API_URL)
  expect(request?.[1]?.headers).toEqual({ ...GITHUB_API_HEADERS, authorization: `Basic ${btoa(clientCredentials)}` })
  expect(request?.[1]?.signal).toBeInstanceOf(AbortSignal)
})

it("returns the verified count immediately while stale data refreshes in the background", async () => {
  const now = Date.now()
  vi.spyOn(Date, "now").mockReturnValue(now)
  await env.CACHE.put(CACHE_KEY, JSON.stringify({ count: 455, fetchedAt: now - STAR_COUNT_REFRESH_AFTER_MS }))
  const response = Promise.withResolvers<Response>()
  const fetch = vi.spyOn(globalThis, "fetch").mockReturnValue(response.promise)

  expect(await getStarCount()).toBe(455)
  response.resolve(Response.json({ stargazers_count: 456 }))
  await flushWaitUntil()

  expect(await getStarCount()).toBe(456)
  expect(fetch).toHaveBeenCalledOnce()
  expect(await env.CACHE.get(CACHE_KEY, "json")).toEqual({ count: 456, fetchedAt: now })
})

it.each([
  { name: "rate limited", response: () => Promise.resolve(new Response(undefined, { status: 429 })) },
  { name: "unavailable", response: () => Promise.resolve(new Response(undefined, { status: 503 })) },
  { name: "offline", response: () => Promise.reject(new Error("offline")) },
  { name: "invalid data", response: () => Promise.resolve(Response.json({ stargazers_count: -1 })) },
])("keeps the last verified count when GitHub is $name, even days later", async ({ response }) => {
  const cached = { count: 456, fetchedAt: Date.now() - STAR_COUNT_REFRESH_AFTER_MS * 72 }
  await env.CACHE.put(CACHE_KEY, JSON.stringify(cached))
  vi.spyOn(globalThis, "fetch").mockImplementation(response)
  const put = vi.spyOn(env.CACHE, "put")

  expect(await getStarCount()).toBe(456)
  await flushWaitUntil()
  expect(await env.CACHE.get(CACHE_KEY, "json")).toEqual(cached)
  expect(put).not.toHaveBeenCalled()
})

it.each([null, 10, {}, { stargazers_count: "wrong" }, { stargazers_count: -1 }, { stargazers_count: 1.5 }])(
  "does not cache invalid upstream data as a successful count: %j",
  async (payload) => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(payload))
    const put = vi.spyOn(env.CACHE, "put")

    await expect(getStarCount()).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION })
    expect(put).not.toHaveBeenCalled()
  },
)

it("allows the query to retry a cold-cache request after GitHub recovers, and keeps GitHub's error out of the answer", async () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(undefined, { status: 503 }))
  fetch.mockResolvedValue(Response.json({ stargazers_count: 456 }))
  const logged = vi.spyOn(console, "error").mockImplementation(() => {})
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  await expect(client.query(starCountQuery)).rejects.toMatchObject({ code: ERROR_CODES.INTERNAL_ERROR })
  expect(logged).toHaveBeenCalledWith(
    "Server function failed",
    expect.objectContaining({ message: "GitHub repository request failed (503)" }),
  )
  expect(client.getQueryData(starCountQuery.queryKey)).toBeUndefined()
  expect(await client.query(starCountQuery)).toBe(456)
})

it.each([
  { cached: "invalid" },
  { cached: 455 },
  { cached: -1 },
  { cached: 1.5 },
  { cached: {} },
  { cached: [] },
  { cached: { count: 456, fetchedAt: "yesterday" } },
  { cached: { count: -1, fetchedAt: Date.now() } },
])("ignores invalid cached counts: $cached", async ({ cached }) => {
  await env.CACHE.put(CACHE_KEY, JSON.stringify(cached))
  vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ stargazers_count: 456 }))

  expect(await getStarCount()).toBe(456)
})

it("returns the live count even when writing it to cache fails", async () => {
  vi.spyOn(env.CACHE, "put").mockRejectedValue(new Error("Cache unavailable"))
  vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ stargazers_count: 456 }))

  expect(await getStarCount()).toBe(456)
})

it("preserves zero from GitHub and the cache", async () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ stargazers_count: 0 }))

  expect(await getStarCount()).toBe(0)
  expect(await getStarCount()).toBe(0)
  expect(fetch).toHaveBeenCalledOnce()
})

it("lets the star count go stale after STAR_COUNT_REFRESH_AFTER_MS in a deployed build, and never in the test build, whose GitHub double answers one fixed count", () => {
  expect(starCountStaleTime(ENVIRONMENT.PRODUCTION)).toBe(STAR_COUNT_REFRESH_AFTER_MS)
  expect(starCountStaleTime(ENVIRONMENT.DEVELOPMENT)).toBe(STAR_COUNT_REFRESH_AFTER_MS)
  expect(starCountStaleTime(ENVIRONMENT.TEST)).toBe(Infinity)
  expect(starCountQuery.staleTime).toBe(starCountStaleTime(import.meta.env.MODE))
})
