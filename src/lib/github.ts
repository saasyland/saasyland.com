import { env, waitUntil } from "cloudflare:workers"

import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import * as zod from "zod"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { MILLISECONDS_PER_HOUR } from "~/src/lib/duration"

import { APP_GITHUB_OWNER, APP_GITHUB_REPO } from "~/src/presentation/branding"

const CACHE_KEY = `github:${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}:stars`

export const STAR_COUNT_REFRESH_AFTER_MS = MILLISECONDS_PER_HOUR

export const STAR_COUNT_FETCH_TIMEOUT_MS = 3000

const starCountSchema = zod.int().nonnegative()
const cachedStarCountSchema = zod.object({ count: starCountSchema, fetchedAt: zod.int().nonnegative() })
const repositorySchema = zod.object({ stargazers_count: starCountSchema })

const fetchStarCount = async (): Promise<number> => {
  const credentials = btoa(`${env.AUTH_GITHUB_CLIENT_ID}:${env.AUTH_GITHUB_CLIENT_SECRET}`)

  const response = await fetch(`https://api.github.com/repos/${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}`, {
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Basic ${credentials}`,
      "user-agent": APP_GITHUB_REPO,
    },
    signal: AbortSignal.timeout(STAR_COUNT_FETCH_TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new Error(`GitHub repository request failed (${response.status})`)
  }

  const { stargazers_count: count } = repositorySchema.parse(await response.json())
  const entry = JSON.stringify({ count, fetchedAt: Date.now() })

  waitUntil(env.CACHE.put(CACHE_KEY, entry))

  return count
}

export const readStarCount = async (): Promise<number> => {
  const cached = cachedStarCountSchema.safeParse(await env.CACHE.get(CACHE_KEY, "json")).data

  if (cached === undefined) {
    return fetchStarCount()
  }

  if (Date.now() - cached.fetchedAt >= STAR_COUNT_REFRESH_AFTER_MS) {
    waitUntil(fetchStarCount())
  }

  return cached.count
}

export const getStarCount = createServerFn({ method: "GET" }).handler(readStarCount)

export const starCountStaleTime = (mode: string): number => (mode === ENVIRONMENT.TEST ? Infinity : STAR_COUNT_REFRESH_AFTER_MS)

export const starCountQuery = queryOptions({
  gcTime: STAR_COUNT_REFRESH_AFTER_MS,
  meta: { public: true },
  queryFn: () => getStarCount(),
  queryKey: ["github", "stars"],
  staleTime: starCountStaleTime(import.meta.env.MODE),
})
