import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { GITHUB } from "~/src/integrations/github/github.constants"
import { githubZodSchemas } from "~/src/integrations/github/github.zod"

import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"

const fetchStarCount = async (): Promise<number> => {
  const credentials = btoa(`${env.AUTH_GITHUB_CLIENT_ID}:${env.AUTH_GITHUB_CLIENT_SECRET}`)

  const response = await fetch(`${GITHUB.API.ORIGIN}${GITHUB.API.REPOSITORY_PATH}`, {
    headers: { ...GITHUB.API.HEADERS, authorization: `Basic ${credentials}` },
    signal: AbortSignal.timeout(STAR_COUNT.FETCH_TIMEOUT_MS),
  })

  if (response.ok) {
    return githubZodSchemas.repository.parse(await response.json()).stargazers_count
  }

  throw new Error(`GitHub repository request failed (${response.status})`)
}

const storeStarCount = (count: number): Promise<void> => env.CACHE.put(STAR_COUNT.CACHE_KEY, JSON.stringify({ count }))

export const refreshStarCount = async (): Promise<void> => {
  await storeStarCount(await fetchStarCount())
}

export const readStarCount = async (): Promise<number | undefined> =>
  githubZodSchemas.cachedStarCount.safeParse(await env.CACHE.get(STAR_COUNT.CACHE_KEY, "json")).data?.count
