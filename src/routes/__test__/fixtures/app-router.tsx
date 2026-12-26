import type { JSX, PropsWithChildren } from "react"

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

import { usePageTimeZone } from "~/src/hooks/use-page-time-zone"

import type { RouterContext } from "~/src/router"

interface TestTranslationsProps extends PropsWithChildren {
  readonly locale: SupportedLocale
}

const TestTranslations = ({ children, locale }: TestTranslationsProps): JSX.Element => {
  const timeZone = usePageTimeZone()

  return (
    <IntlProvider formats={I18N.FORMATS} locale={locale} messages={getTestMessages(locale)} timeZone={timeZone}>
      {children}
    </IntlProvider>
  )
}

const createTestRoot = (locale: SupportedLocale) =>
  createRootRouteWithContext<RouterContext>()({
    component: () => (
      <TestTranslations locale={locale}>
        <AriaProvider>
          <Outlet />
        </AriaProvider>
      </TestTranslations>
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
  const root = createTestRoot(locale)
  const router = createRouter({
    context: { queryClient },
    defaultPendingMinMs: 0,
    history: createMemoryHistory({ initialEntries: [path] }),
    routeTree: root.addChildren(routesOf(root)),
  })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await act(() => router.load())

  return { queryClient, router, user: userEvent.setup({ delay: null }) }
}
