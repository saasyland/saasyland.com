import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"

import { STAR_COUNT_REFRESH_AFTER_MS } from "~/src/data/repository-stars"

import { withRequest } from "~/src/lib/with-request"

export const getStarCount = createServerFn({ method: "GET" })
  .middleware([withRequest])
  .handler(async () => {
    const { readStarCount } = await import("~/src/integrations/github/github.stars")

    const count = await readStarCount()
    if (typeof count !== "number") {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    return count
  })

export const starCountStaleTime = (mode: string): number => (mode === ENVIRONMENT.TEST ? Infinity : STAR_COUNT_REFRESH_AFTER_MS)

export const starCountQuery = queryOptions({
  gcTime: STAR_COUNT_REFRESH_AFTER_MS,
  meta: { public: true },
  queryFn: () => getStarCount(),
  queryKey: ["github", "stars"],
  staleTime: starCountStaleTime(import.meta.env.MODE),
})
