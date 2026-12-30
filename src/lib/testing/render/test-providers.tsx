import type { PropsWithChildren } from "react"

import { type QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { type AnyRouter, Match, RouterContextProvider } from "@tanstack/react-router"

import { AriaProvider } from "~/src/providers/aria-provider"

import { present } from "~/src/lib/testing/lib/present"

export const TestProviders = ({
  children,
  router,
  queryClient,
}: PropsWithChildren<{
  readonly router: AnyRouter
  readonly queryClient: QueryClient
}>) => {
  const [matchedRoutes] = router.getMatchedRoutes(router.state.location.pathname)
  const route = present(matchedRoutes.findLast(Boolean))
  const routeId = String(route.id)
  const options = { ...route.options, component: () => children }
  Reflect.set(router.routesById, routeId, Object.create(route, { options: { value: options } }))

  return (
    <QueryClientProvider client={queryClient}>
      <RouterContextProvider router={router}>
        <AriaProvider>
          <Match routeId={routeId} />
        </AriaProvider>
      </RouterContextProvider>
    </QueryClientProvider>
  )
}
