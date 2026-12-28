import type { QueryClient } from "@tanstack/react-query"

import { starCountQuery } from "~/src/integrations/github/github.star-query"
import { refreshStarCount } from "~/src/integrations/github/github.stars"

import { executeQuery } from "~/src/lib/testing/lib/query"

export const TEST_STAR_COUNT = 98_765

export const seedStarCount = (queryClient: QueryClient): void => {
  queryClient.setQueryData(starCountQuery.queryKey, TEST_STAR_COUNT)
}

export const readRefreshedStarCount = async (): Promise<number> => {
  await refreshStarCount()

  return executeQuery(starCountQuery)
}
