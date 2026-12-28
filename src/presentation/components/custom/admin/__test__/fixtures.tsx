import type { ReactElement } from "react"

import { QueryClient } from "@tanstack/react-query"
import { createRootRoute, createRoute, defaultStringifySearch } from "@tanstack/react-router"
import { IntlProvider } from "use-intl/react"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { seedAuthQueries } from "~/src/presentation/components/custom/admin/__test__/fixtures/auth"
import { seedAnalyticsQueries } from "~/src/presentation/components/custom/admin/analytics/__test__/fixtures/analytics"
import { seedCoursesQueries } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/courses"
import { seedLicenseQueries } from "~/src/presentation/components/custom/admin/license/__test__/fixtures/license"
import { seedNewsletterQueries } from "~/src/presentation/components/custom/admin/newsletter/__test__/fixtures/newsletter"
import { seedPaymentsQueries } from "~/src/presentation/components/custom/admin/payments/__test__/fixtures/payments"
import { seedProductsQueries } from "~/src/presentation/components/custom/admin/products/__test__/fixtures/products"
import { seedTeamQueries } from "~/src/presentation/components/custom/admin/users/__test__/fixtures/team"

import { ROUTES, ROUTE_IDS } from "~/src/routes"

export const adminMessages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)

export const seedAdminQueries = (queryClient: QueryClient): void => {
  for (const seed of [
    seedAnalyticsQueries,
    seedAuthQueries,
    seedCoursesQueries,
    seedLicenseQueries,
    seedNewsletterQueries,
    seedPaymentsQueries,
    seedProductsQueries,
    seedTeamQueries,
  ]) {
    seed(queryClient)
  }
}

export const adminQueryClient = () => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false, staleTime: Infinity } } })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: AUTH.ROLE.ADMIN }))
  seedAdminQueries(queryClient)

  return queryClient
}

export const dashboardRouter = (period: TimeSeries["period"]) => {
  const root = createRootRoute()
  const dashboard = createRoute({ getParentRoute: () => root, path: ROUTE_IDS.ADMIN.INDEX })

  return createTestRouter({
    path: `${ROUTES.ADMIN.INDEX}${defaultStringifySearch({ period })}`,
    routeTree: root.addChildren([dashboard]),
  })
}

export const renderAdmin = ({
  path = ROUTES.ADMIN.INDEX,
  queryClient = adminQueryClient(),
  router = createTestRouter({ path }),
  ui,
}: {
  readonly path?: string
  readonly queryClient?: QueryClient
  readonly router?: ReturnType<typeof createTestRouter>
  readonly ui: ReactElement
}) =>
  renderWithRouter({
    queryClient,
    router,
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale={I18N.SUPPORTED_LOCALE.EN_US} messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
        {ui}
      </IntlProvider>
    ),
  })

export const breadcrumbDividers = (container: HTMLElement) =>
  [...container.querySelectorAll("span[aria-hidden]")].filter((span) => span.textContent === "/")
