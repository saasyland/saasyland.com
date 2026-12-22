import { type QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRootRouteWithContext,
  createRoute,
  createRouter,
} from "@tanstack/react-router"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { reportElementSize } from "~/src/platform/testing/lib/resize-observer"
import { rangeLabel } from "~/src/platform/testing/lib/time-range-labels"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { LOCALE_REWRITE } from "~/src/integrations/use-intl/i18n.utils"

import { DEFAULT_PERIOD, type Period, TIME_BUCKET, TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { pointsOf, previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"
import { licenseCountsQuery } from "~/src/modules/license/use-cases/get-license-counts"
import { newSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-new-subscribers"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { Route as DashboardRoute } from "~/src/routes/admin.index"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixture-date"
import { adminMessages, adminQueryClient, renderAdminPage } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminDashboardPending } from "~/src/presentation/components/custom/admin/dashboard/admin-dashboard-pending"
import { TimeSeriesBars } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

import authDashboardMessages from "~/messages/en-US/dashboard.auth.json"
import coursesDashboardMessages from "~/messages/en-US/dashboard.courses.json"
import licenseDashboardMessages from "~/messages/en-US/dashboard.license.json"
import paymentsDashboardMessages from "~/messages/en-US/dashboard.payments.json"
import pagesAdminDashboardMessages from "~/messages/en-US/pages.admin.dashboard.json"
import type { RouterContext } from "~/src/router"
import { ROUTES } from "~/src/routes"

const CHART_SIZE = { height: 200, width: 320 } as const

beforeAll(() => TimeSeriesBars.preload?.())

afterEach(() => vi.restoreAllMocks())

interface PeriodSeed {
  readonly period: Period
  readonly queryClient: QueryClient
}

const EMPTY_PERIOD_FIGURES: readonly ((seed: PeriodSeed) => void)[] = [
  ({ period, queryClient }) => {
    queryClient.setQueryData(revenueQuery({ period }).queryKey, { bucket: TIME_BUCKET.DAY, currencies: [] })
  },
  ({ period, queryClient }) => {
    queryClient.setQueryData(newLearnersQuery({ period }).queryKey, { current: 0, previous: 0 })
  },
  ({ period, queryClient }) => {
    queryClient.setQueryData(newSubscribersQuery({ period }).queryKey, { current: 0, previous: 0 })
  },
]

const seedPeriod = ({ period, queryClient, signups }: PeriodSeed & { readonly signups: number }): void => {
  const series = timeSeries({ now: fixtureDate, range: period })
  const [lastDayStart] = series.starts.toReversed()
  const lastDay = lastDayStart?.toISOString().slice(0, 10) ?? ""

  queryClient.setQueryData(userSignupsQuery({ period }).queryKey, {
    bucket: series.bucket,
    points: pointsOf({ series, values: new Map([[lastDay, signups]]) }),
    previous: { points: pointsOf({ series: previousTimeSeries({ now: fixtureDate, range: period }), values: new Map() }), total: 0 },
    total: signups,
  })
  for (const seedFigures of EMPTY_PERIOD_FIGURES) {
    seedFigures({ period, queryClient })
  }
}

const renderDashboard = async ({
  path = ROUTES.ADMIN.INDEX,
  queryClient,
}: {
  readonly path?: string
  readonly queryClient: QueryClient
}) => {
  const root = createRootRouteWithContext<RouterContext>()({ component: Outlet })
  const admin = createRoute({ component: Outlet, getParentRoute: () => root, path: ROUTES.ADMIN.INDEX })
  Object.assign(DashboardRoute.options, {
    getParentRoute: () => admin,
    id: "/admin/",

    loader: () => ({
      locale: I18N.DEFAULT_LOCALE,
      metadata: { description: pagesAdminDashboardMessages.metadata.description, title: pagesAdminDashboardMessages.metadata.title },
    }),

    path: "/",
  })
  const router = createRouter({
    context: { queryClient },
    defaultPendingMinMs: 0,
    history: createMemoryHistory({ initialEntries: [path] }),
    rewrite: LOCALE_REWRITE,
    routeTree: root.addChildren([admin.addChildren([DashboardRoute])]),
  })
  render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())

  return router
}

describe("admin dashboard", () => {
  it("lays out the figures, the full-width charts and the compact panels of the last 30 days", async () => {
    reportElementSize(CHART_SIZE)
    await renderDashboard({ queryClient: adminQueryClient() })

    await expect(screen.findByRole("heading", { level: 1, name: pagesAdminDashboardMessages.metadata.title })).resolves.toBeVisible()
    expect(screen.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_30_DAYS) })).toBeChecked()
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toStrictEqual([
      paymentsDashboardMessages.revenue.title,
      authDashboardMessages.signups.title,
      pagesAdminDashboardMessages.activity.title,
      pagesAdminDashboardMessages.users.title,
      licenseDashboardMessages.unlicensedOrders.title,
      licenseDashboardMessages.licenses.title,
      coursesDashboardMessages.progress.title,
    ])
    expect(screen.getByRole("link", { name: paymentsDashboardMessages.netRevenue })).toBeVisible()
  })

  it("keeps the period in the address, without the default, and redraws every figure and chart for it", async () => {
    reportElementSize(CHART_SIZE)
    const user = userEvent.setup()
    const queryClient = adminQueryClient()
    seedPeriod({ period: DEFAULT_PERIOD, queryClient, signups: 4 })
    seedPeriod({ period: TIME_RANGE.LAST_7_DAYS, queryClient, signups: 2 })
    const router = await renderDashboard({ queryClient })

    await expect(screen.findByText("4 new users")).resolves.toBeVisible()

    await user.click(screen.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_7_DAYS) }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe(`?period=${TIME_RANGE.LAST_7_DAYS}`)
    })

    expect(screen.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_7_DAYS) })).toBeChecked()
    await expect(screen.findByText("2 new users")).resolves.toBeVisible()
    expect(screen.getByText("2 new users").closest("[aria-busy]")).toHaveAttribute("aria-busy", "false")
    expect(screen.getByRole("link", { name: authDashboardMessages.signups.title }).closest("dt")?.nextElementSibling).toHaveTextContent(
      "None in the previous 7 days",
    )

    await user.click(screen.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_30_DAYS) }))
    await waitFor(() => {
      expect(router.state.location.searchStr).toBe("")
    })
  })

  it("opens on the period the address names", async () => {
    reportElementSize(CHART_SIZE)
    const queryClient = adminQueryClient()
    seedPeriod({ period: TIME_RANGE.LAST_90_DAYS, queryClient, signups: 9 })
    await renderDashboard({ path: `${ROUTES.ADMIN.INDEX}?period=${TIME_RANGE.LAST_90_DAYS}`, queryClient })

    await expect(screen.findByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_90_DAYS) })).resolves.toBeChecked()
    expect(screen.getByText("9 new users")).toBeVisible()
    expect(screen.getByRole("link", { name: authDashboardMessages.signups.title }).closest("dt")?.nextElementSibling).toHaveTextContent(
      "None in the previous 90 days",
    )
  })

  it("replaces the route's pending UI when the dashboard loader finishes", async () => {
    vi.spyOn(globalThis, "scrollTo").mockReturnValue()
    vi.spyOn(DashboardRoute, "useSearch").mockReturnValue({ period: DEFAULT_PERIOD })
    const pending = Promise.withResolvers<null>()
    const queryClient = adminQueryClient()

    const Page = present(DashboardRoute.options.component)

    const root = createRootRoute({
      component: () => (
        <QueryClientProvider client={queryClient}>
          <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
            <Outlet />
          </IntlProvider>
        </QueryClientProvider>
      ),
    })
    const dashboard = createRoute({
      component: Page,
      getParentRoute: () => root,
      loader: () => pending.promise,
      path: ROUTES.ADMIN.INDEX,
      pendingComponent: AdminDashboardPending,
    })
    const router = createRouter({
      defaultPendingMinMs: 0,
      defaultPendingMs: 0,
      history: createMemoryHistory({ initialEntries: [ROUTES.ADMIN.INDEX] }),
      routeTree: root.addChildren([dashboard]),
    })
    const { container } = render(<RouterProvider router={router} />)
    await waitFor(() => {
      expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    })

    expect(screen.queryByRole("button")).not.toBeInTheDocument()

    await act(async () => {
      pending.resolve(null)
      await pending.promise
    })

    await expect(screen.findByRole("heading", { level: 1, name: pagesAdminDashboardMessages.metadata.title })).resolves.toBeVisible()
  })
})

describe("a dashboard source that fails", () => {
  it("shows a panel that cannot load as unavailable and renders the rest of the dashboard", () => {
    vi.spyOn(DashboardRoute, "useSearch").mockReturnValue({ period: DEFAULT_PERIOD })
    const queryClient = adminQueryClient()
    queryClient.setDefaultOptions({ queries: { ...queryClient.getDefaultOptions().queries, retryOnMount: false } })
    queryClient.removeQueries({ queryKey: licenseCountsQuery.queryKey })
    queryClient
      .getQueryCache()
      .build(queryClient, { queryKey: licenseCountsQuery.queryKey })
      .setState({ error: new Error("D1 unavailable"), fetchStatus: "idle", status: "error" })
    vi.spyOn(console, "error").mockReturnValue()
    renderAdminPage({ Page: DashboardRoute.options.component, queryClient })

    expect(screen.getByText(pagesAdminDashboardMessages.unavailable.panel)).toBeVisible()
    expect(screen.queryByRole("heading", { level: 2, name: licenseDashboardMessages.licenses.title })).toBeNull()
    expect(screen.getByRole("heading", { level: 2, name: paymentsDashboardMessages.revenue.title })).toBeVisible()
    expect(screen.getByRole("heading", { level: 2, name: pagesAdminDashboardMessages.users.title })).toBeVisible()
  })

  it("leaves a role without the panels' permissions a dashboard without them, and spans a lone last panel across both columns", () => {
    vi.spyOn(DashboardRoute, "useSearch").mockReturnValue({ period: DEFAULT_PERIOD })
    const queryClient = adminQueryClient()
    queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: ROLE_CODES.EDITOR }))
    renderAdminPage({ Page: DashboardRoute.options.component, queryClient })

    const progress = screen.getByRole("heading", { level: 2, name: coursesDashboardMessages.progress.title }).closest("[data-slot=card]")

    expect(progress?.parentElement?.children).toHaveLength(1)
    expect(within(present(progress?.parentElement)).queryByRole("heading", { name: pagesAdminDashboardMessages.users.title })).toBeNull()
  })
})
