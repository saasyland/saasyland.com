import { useQuery } from "@tanstack/react-query"
import * as zod from "zod"

import { starCountQuery } from "~/src/integrations/github/github.star-query"

import { STAR_COUNT_STAMP } from "~/src/data/repository-stars"

import { readBodyStamp } from "~/src/lib/body-stamp"

const stampSchema = zod.string().regex(/^\d+$/u).transform(Number)

export const useStarCount = (): number | undefined => {
  const stamped = stampSchema.safeParse(readBodyStamp(STAR_COUNT_STAMP)).data

  const { data } = useQuery({ ...starCountQuery, enabled: stamped === undefined })

  return stamped ?? data
}
