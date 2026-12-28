import type { JSX } from "react"

import { queryOptions, useQuery } from "@tanstack/react-query"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { getAffonsoProgramId } from "~/src/integrations/affonso/affonso.program"

const affonsoProgramQuery = queryOptions({
  gcTime: Infinity,
  queryFn: () => getAffonsoProgramId(),
  queryKey: ["affonso", "programId"],
  staleTime: Infinity,
})

export const AffiliatePixel = (): JSX.Element | undefined => {
  const programId = useQuery(affonsoProgramQuery).data

  if (programId) {
    return <script async data-affonso={programId} data-cookie_duration={AFFONSO.TERMS.COOKIE_DAYS} src={AFFONSO.PIXEL_URL} />
  }
}
