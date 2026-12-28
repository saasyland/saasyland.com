import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { readStarCount } from "~/src/integrations/github/github.stars"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"
import { AppError } from "~/src/modules/_core/utils/errors"

import { withRequest } from "~/src/lib/http/with-request"

export const getStarCount = createServerFn({ method: "GET" })
  .middleware([withRequest])
  .handler(async () => {
    const count = await readStarCount()
    if (typeof count === "number") {
      return count
    }

    throw new AppError(ERROR_CODES.NOT_FOUND)
  })

export const starCountStaleTime = (mode: string): number => (mode === ENVIRONMENT.NAME.TEST ? Infinity : STAR_COUNT.REFRESH_AFTER_MS)

export const starCountQuery = queryOptions({
  gcTime: STAR_COUNT.REFRESH_AFTER_MS,
  meta: { public: true },
  queryFn: () => getStarCount(),
  queryKey: ["github", "stars"],
  staleTime: starCountStaleTime(import.meta.env.MODE),
})
