import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  type AnyRoute,
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRouteWithContext,
  createRouter,
} from "@tanstack/react-router"
import { act, render } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"

import { AriaProvider } from "~/src/providers/aria-provider"

import { QUERY_STALE_TIME_MS } from "~/src/integrations/tanstack-query/query.constants"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { RouterContext } from "~/src/router"

const createTestRoot = () =>
  createRootRouteWithContext<RouterContext>()({
    component: () => (
      <AriaProvider>
        <Outlet />
      </AriaProvider>
    ),
  })

interface AppRoutes {
  readonly locale?: SupportedLocale
  readonly path: string
  readonly routesOf: (root: ReturnType<typeof createTestRoot>) => readonly AnyRoute[]
}

export const renderAppRoutes = async ({ locale = "en-US", path, routesOf }: AppRoutes) => {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false, staleTime: QUERY_STALE_TIME_MS } },
  })
  const root = createTestRoot()
  const router = createRouter({
    context: { queryClient },
    defaultPendingMinMs: 0,
    history: createMemoryHistory({ initialEntries: [path] }),
    routeTree: root.addChildren(routesOf(root)),
  })
  render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())

  return { queryClient, router, user: userEvent.setup({ delay: null }) }
}
