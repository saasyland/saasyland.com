import type { JSX } from "react"

import { queryOptions, useQuery } from "@tanstack/react-query"
import * as zod from "zod"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { getAffonsoProgramId } from "~/src/integrations/affonso/affonso.program"

import { AFFILIATE_TERMS } from "~/src/data/affiliates"

const programIdSchema = zod.string().min(1)

const affonsoProgramQuery = queryOptions({
  gcTime: Infinity,
  meta: { public: true },
  queryFn: () => getAffonsoProgramId(),
  queryKey: ["affonso", "programId"],
  select: (programId) => programIdSchema.safeParse(programId),
  staleTime: Infinity,
})

export const AffiliatePixel = (): JSX.Element | undefined => {
  const { data: programId, isSuccess } = useQuery(affonsoProgramQuery)

  if (!isSuccess || !programId.success) {
    return
  }

  return <script async data-affonso={programId.data} data-cookie_duration={AFFILIATE_TERMS.COOKIE_DAYS} src={AFFONSO.PIXEL_URL} />
}
