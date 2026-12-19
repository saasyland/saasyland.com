import { QueryClient } from "@tanstack/react-query"

import { markSessionOnDocument } from "~/src/modules/session/session.document"

const BROWSER_ROUTER = { isServer: false }

export const createMarkingQueryClient = (queryClient = new QueryClient()): QueryClient => {
  queryClient.getQueryCache().subscribe((event) => {
    markSessionOnDocument({ event, router: BROWSER_ROUTER })
  })

  return queryClient
}
