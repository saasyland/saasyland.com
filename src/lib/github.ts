import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { STAR_COUNT_REFRESH_HOURS } from "~/src/data/repository-stars"

import { MILLISECONDS_PER_HOUR } from "~/src/lib/duration"
import { withRequest } from "~/src/lib/with-request"

export const STAR_COUNT_REFRESH_AFTER_MS = STAR_COUNT_REFRESH_HOURS * MILLISECONDS_PER_HOUR

export const getStarCount = createServerFn({ method: "GET" })
  .middleware([withRequest])
  .handler(async () => {
    const { readStarCount } = await import("~/src/lib/github-stars")

    return readStarCount()
  })

export const starCountStaleTime = (mode: string): number => (mode === ENVIRONMENT.TEST ? Infinity : STAR_COUNT_REFRESH_AFTER_MS)

export const starCountQuery = queryOptions({
  gcTime: STAR_COUNT_REFRESH_AFTER_MS,
  meta: { public: true },
  queryFn: () => getStarCount(),
  queryKey: ["github", "stars"],
  staleTime: starCountStaleTime(import.meta.env.MODE),
})
