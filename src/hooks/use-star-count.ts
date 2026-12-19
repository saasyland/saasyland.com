import { useQuery } from "@tanstack/react-query"
import * as zod from "zod"

import { starCountQuery } from "~/src/integrations/github/github.star-query"

import { useBodyStamp } from "~/src/hooks/use-body-stamp"

import { STAR_COUNT_STAMP } from "~/src/data/repository-stars"

const stampSchema = zod.string().regex(/^\d+$/u).transform(Number)

export const useStarCount = (): number | undefined => {
  const stamp = stampSchema.safeParse(useBodyStamp(STAR_COUNT_STAMP))

  const { data } = useQuery({ ...starCountQuery, enabled: !stamp.success })

  return stamp.data ?? data
}
