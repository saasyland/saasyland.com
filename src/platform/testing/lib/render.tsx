import type { PropsWithChildren, ReactElement } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  type AnyRoute,
  RouterContextProvider,
  type RouterHistory,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router"
import { type RenderOptions, render } from "@testing-library/react"

import { AriaProvider } from "~/src/providers/aria-provider"

import { LOCALE_REWRITE } from "~/src/integrations/use-intl/i18n.utils"

export const createTestRouter = ({
  path = "/",
  history = createMemoryHistory({ initialEntries: [path] }),
  routeTree = createRootRoute(),
}: { readonly history?: RouterHistory; readonly path?: string; readonly routeTree?: AnyRoute } = {}) => {
  const router = createRouter({ history, rewrite: LOCALE_REWRITE, routeTree })
  router.stores.setMatches(router.matchRoutes(router.state.location.pathname))

  return router
}

export const TestProviders = ({
  children,
  router,
  queryClient,
}: PropsWithChildren<{
  readonly router: ReturnType<typeof createTestRouter>
  readonly queryClient: QueryClient
}>) => (
  <QueryClientProvider client={queryClient}>
    <RouterContextProvider router={router}>
      <AriaProvider>{children}</AriaProvider>
    </RouterContextProvider>
  </QueryClientProvider>
)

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
