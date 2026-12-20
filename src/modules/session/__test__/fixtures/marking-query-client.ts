import { QueryClient } from "@tanstack/react-query"

import { markSessionOnDocument } from "~/src/modules/session/session.document"

const BROWSER_ROUTER = { isServer: false }

export const createMarkingQueryClient = (queryClient = new QueryClient()): QueryClient => {
  queryClient.getQueryCache().subscribe(() => {
    markSessionOnDocument({ queryClient, router: BROWSER_ROUTER })
  })

  return queryClient
}
