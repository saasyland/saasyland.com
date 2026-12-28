import { useQuery } from "@tanstack/react-query"

import { starCountQuery } from "~/src/integrations/github/github.star-query"

import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

import { useBodyStamp } from "~/src/hooks/browser/use-body-stamp"

export const useStarCount = (): number | undefined => {
  const stamp = fieldsZodSchemas.digits.safeParse(useBodyStamp(STAR_COUNT.STAMP))

  const { data } = useQuery({ ...starCountQuery, enabled: !stamp.success })

  return stamp.data ?? data
}
