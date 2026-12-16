import "@tanstack/react-start/server-only"

import { env, waitUntil } from "cloudflare:workers"

import * as zod from "zod"

import { GITHUB_API_HEADERS, GITHUB_REPOSITORY_API_URL } from "~/src/integrations/github/github.constants"

import { STAR_COUNT_FETCH_TIMEOUT_MS } from "~/src/data/repository-stars"

import { APP_GITHUB_OWNER, APP_GITHUB_REPO } from "~/src/presentation/branding"

const CACHE_KEY = `github:${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}:stars`

const starCountSchema = zod.int().nonnegative()
const cachedStarCountSchema = zod.object({ count: starCountSchema })
const repositorySchema = zod.object({ stargazers_count: starCountSchema })

const fetchStarCount = async (): Promise<number> => {
  const credentials = btoa(`${env.AUTH_GITHUB_CLIENT_ID}:${env.AUTH_GITHUB_CLIENT_SECRET}`)

  const response = await fetch(GITHUB_REPOSITORY_API_URL, {
    headers: { ...GITHUB_API_HEADERS, authorization: `Basic ${credentials}` },
    signal: AbortSignal.timeout(STAR_COUNT_FETCH_TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new Error(`GitHub repository request failed (${response.status})`)
  }

  return repositorySchema.parse(await response.json()).stargazers_count
}

const storeStarCount = (count: number): Promise<void> => env.CACHE.put(CACHE_KEY, JSON.stringify({ count }))

export const refreshStarCount = async (): Promise<void> => {
  await storeStarCount(await fetchStarCount())
}

export const readStarCount = async (): Promise<number> => {
  const cached = cachedStarCountSchema.safeParse(await env.CACHE.get(CACHE_KEY, "json")).data

  if (cached) {
    return cached.count
  }

  const count = await fetchStarCount()
  waitUntil(storeStarCount(count))

  return count
}
