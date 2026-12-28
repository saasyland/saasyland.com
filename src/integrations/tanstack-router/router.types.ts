import type { QueryClient } from "@tanstack/react-query"

export interface Router {
  context: {
    readonly queryClient: QueryClient
    readonly timeZone?: string
  }
  events: {
    readonly subscribe: (
      type: "onRendered",
      listener: (navigation: { readonly fromLocation?: object; readonly pathChanged: boolean }) => void,
    ) => () => void
  }
}
