import { env } from "cloudflare:workers"

import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"

import { withRequest } from "~/src/lib/http/with-request"

export const getAffonsoProgramId = createServerFn({ method: "GET" })
  .middleware([withRequest])
  .handler(() => env.AFFONSO_PROGRAM_ID)

export const affonsoProgramQuery = queryOptions({
  gcTime: Infinity,
  meta: { public: true },
  queryFn: () => getAffonsoProgramId(),
  queryKey: AFFONSO.QUERY_KEYS.PROGRAM,
  staleTime: Infinity,
})
