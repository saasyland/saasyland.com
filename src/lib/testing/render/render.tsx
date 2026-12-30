import type { ReactElement } from "react"

import { QueryClient } from "@tanstack/react-query"
import {
  type AnyRoute,
  type RouterHistory,
  createMemoryHistory,
  createRootRoute,
  createRouter,
  defaultParseSearch,
} from "@tanstack/react-router"
import { type RenderOptions, render } from "@testing-library/react"

import { localeRewrite } from "~/src/integrations/use-intl/i18n.locale"

import { TestProviders } from "~/src/lib/testing/render/test-providers"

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
