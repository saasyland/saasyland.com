import type { ComponentType, ReactElement } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Outlet, type RouteComponent, RouterProvider, createRootRoute, createRoute } from "@tanstack/react-router"
import { act, render } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"

import { present } from "~/src/platform/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { AriaProvider } from "~/src/providers/aria-provider"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { seedAnalyticsQueries } from "~/src/presentation/components/custom/admin/__test__/analytics.fixtures"
import { seedAuthQueries } from "~/src/presentation/components/custom/admin/__test__/auth.fixtures"
import { seedCoursesQueries } from "~/src/presentation/components/custom/admin/__test__/courses.fixtures"
import { seedLicenseQueries } from "~/src/presentation/components/custom/admin/__test__/license.fixtures"
import { seedNewsletterQueries } from "~/src/presentation/components/custom/admin/__test__/newsletter.fixtures"
import { seedPaymentsQueries } from "~/src/presentation/components/custom/admin/__test__/payments.fixtures"
import { seedProductsQueries } from "~/src/presentation/components/custom/admin/__test__/products.fixtures"
import { seedTeamQueries } from "~/src/presentation/components/custom/admin/__test__/team.fixtures"

interface AdminRenderOptions {
  readonly path?: string
  readonly queryClient?: QueryClient
}

export const adminMessages = getTestMessages("en-US")

export const adminQueryClient = () => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false, staleTime: Infinity } } })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))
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

  return queryClient
}

export const renderAdmin = ({
  path = "/admin",
  queryClient = adminQueryClient(),
  ui,
}: AdminRenderOptions & { readonly ui: ReactElement }) =>
  renderWithRouter({
    queryClient,
    router: createTestRouter({ path }),
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
        {ui}
      </IntlProvider>
    ),
  })

export const renderAdminRoute = async ({
  Page,
  path,
  id = path,
  queryClient = adminQueryClient(),
  url,
}: {
  readonly Page: RouteComponent
  readonly id?: string
  readonly path: string
  readonly queryClient?: QueryClient
  readonly url: string
}) => {
  const root = createRootRoute({
    component: () => (
      <AriaProvider>
        <Outlet />
      </AriaProvider>
    ),
  })
  const route = createRoute({ component: Page, getParentRoute: () => root, path })
  Object.assign(route.options, { id })
  const router = createTestRouter({ path: url, routeTree: root.addChildren([route]) })
  const rendered = render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())

  return { ...rendered, queryClient, router }
}

export const renderAdminPage = ({ Page, ...options }: AdminRenderOptions & { readonly Page: ComponentType | undefined }) => {
  const RoutePage = present(Page)

  return renderAdmin({ ...options, ui: <RoutePage /> })
}

export const breadcrumbDividers = (container: HTMLElement) =>
  [...container.querySelectorAll("span[aria-hidden]")].filter((span) => span.textContent === "/")
