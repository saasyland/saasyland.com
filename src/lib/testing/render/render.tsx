import type { PropsWithChildren, ReactElement } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  type AnyRoute,
  Match,
  RouterContextProvider,
  type RouterHistory,
  createMemoryHistory,
  createRootRoute,
  createRouter,
  defaultParseSearch,
} from "@tanstack/react-router"
import { type RenderOptions, render } from "@testing-library/react"

import { AriaProvider } from "~/src/providers/aria-provider"

import { localeRewrite } from "~/src/integrations/use-intl/i18n.locale"

import { present } from "~/src/lib/testing/lib/present"

export const createTestRouter = ({
  path = "/",
  history = createMemoryHistory({ initialEntries: [path] }),
  routeTree = createRootRoute(),
}: { readonly history?: RouterHistory; readonly path?: string; readonly routeTree?: AnyRoute } = {}) => {
  const router = createRouter({ history, rewrite: localeRewrite, routeTree })
  const { pathname, searchStr } = router.state.location
  const matches = router.matchRoutes(pathname, defaultParseSearch(searchStr))
  for (const match of matches) {
    match.status = "success"
  }

  router.stores.setMatches(matches)
  history.subscribe(({ action }) => {
    void router.load({ action })
  })

  return router
}

export const TestProviders = ({
  children,
  router,
  queryClient,
}: PropsWithChildren<{
  readonly router: ReturnType<typeof createTestRouter>
  readonly queryClient: QueryClient
}>) => {
  const [matchedRoutes] = router.getMatchedRoutes(router.state.location.pathname)
  const route = present(matchedRoutes.findLast(Boolean))
  const routeId = String(route.id)
  const options = { ...route.options, component: () => children }
  const page: unknown = Object.create(route, { options: { value: options } })
  Object.assign(router.routesById, { [routeId]: page })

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

export const renderWithRouter = ({
  queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } }),
  router = createTestRouter(),
  ui,
  ...options
}: RenderOptions & {
  readonly queryClient?: QueryClient
  readonly router?: ReturnType<typeof createTestRouter>
  readonly ui: ReactElement
}) => ({
  ...render(
    <TestProviders router={router} queryClient={queryClient}>
      {ui}
    </TestProviders>,
    options,
  ),
  queryClient,
  router,
})
