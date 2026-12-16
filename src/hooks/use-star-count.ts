import { useQuery } from "@tanstack/react-query"
import * as zod from "zod"

import { starCountQuery } from "~/src/integrations/github/github.star-query"

import { STAR_COUNT_STAMP } from "~/src/data/repository-stars"

const NO_STAMP = ""

const stampSchema = zod.string().regex(/^\d+$/u).transform(Number)

const readStamp = (): string => (typeof document === "undefined" ? NO_STAMP : (document.body.getAttribute(STAR_COUNT_STAMP) ?? NO_STAMP))

export const useStarCount = (): number | undefined => {
  const stamped = stampSchema.safeParse(readStamp()).data

  const { data } = useQuery({ ...starCountQuery, enabled: stamped === undefined })

  return stamped ?? data
}
