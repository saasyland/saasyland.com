import type { JSX } from "react"

import { queryOptions, useQuery } from "@tanstack/react-query"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { getAffonsoProgramId } from "~/src/integrations/affonso/affonso.program"

import { AFFILIATE_TERMS } from "~/src/data/affiliates"

const affonsoProgramQuery = queryOptions({
  gcTime: Infinity,
  meta: { public: true },
  queryFn: () => getAffonsoProgramId(),
  queryKey: ["affonso", "programId"],
  staleTime: Infinity,
})

export const AffiliatePixel = (): JSX.Element | undefined => {
  const { data: programId } = useQuery(affonsoProgramQuery)

  if (programId === undefined) {
    return
  }

  return <script async data-affonso={programId} data-cookie_duration={AFFILIATE_TERMS.COOKIE_DAYS} src={AFFONSO.PIXEL_URL} />
}
