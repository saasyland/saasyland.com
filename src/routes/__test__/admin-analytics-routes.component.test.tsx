import { QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRouteWithContext, createRouter } from "@tanstack/react-router"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { beforeAll, describe, expect, it } from "vite-plus/test"

import { trafficQuery } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { LOCALE_REWRITE } from "~/src/integrations/use-intl/i18n.utils"

import { TIME_RANGE } from "~/src/modules/_core/constants/time-series"

import { Route as AnalyticsRoute } from "~/src/routes/admin.analytics"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/lib/render"
import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { rangeLabel } from "~/src/lib/testing/lib/time-range-labels"

import { adminMessages, adminQueryClient } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { analyticsTraffic } from "~/src/presentation/components/custom/admin/analytics/__test__/analytics.fixtures"
import { AdminAnalyticsPending } from "~/src/presentation/components/custom/admin/analytics/admin-analytics-pending"
import { TimeSeriesBars } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

import labels from "~/messages/en-US/pages.admin.analytics.json"
import type { RouterContext } from "~/src/router"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

beforeAll(() => TimeSeriesBars.preload?.())

const WEEK_VIEWS = 77

const renderAnalytics = async () => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(
    trafficQuery({ range: TIME_RANGE.LAST_7_DAYS }).queryKey,
    analyticsTraffic({ range: TIME_RANGE.LAST_7_DAYS, views: WEEK_VIEWS }),
  )
  const root = createRootRouteWithContext<RouterContext>()({ component: Outlet })
  Object.assign(AnalyticsRoute.options, {
    getParentRoute: () => root,
    id: "/admin/analytics",
    loader: () => ({ locale: "en-US", metadata: { description: labels.metadata.description, title: labels.metadata.title } }),
    path: "/admin/analytics",
  })
  const router = createRouter({
    context: { queryClient },
    defaultPendingMinMs: 0,
    history: createMemoryHistory({ initialEntries: [ROUTES.ADMIN.ANALYTICS] }),
    rewrite: LOCALE_REWRITE,
    routeTree: root.addChildren([AnalyticsRoute]),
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

const viewsShown = (): string | null | undefined =>
  screen.getByText(labels.traffic.views, { exact: true, selector: "dt" }).nextElementSibling?.textContent

describe("admin analytics", () => {
  it("shows the traffic, the funnel, buyer retention and churn of the last 30 days", async () => {
    await renderAnalytics()

    await expect(screen.findByRole("heading", { level: 1, name: labels.title })).resolves.toBeVisible()

    for (const title of [labels.traffic.title, labels.funnel.title, labels.retention.title, labels.churn.title]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeVisible()
    }

    expect(screen.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_30_DAYS) })).toBeChecked()
    expect(viewsShown()).toBe("1,234")
  })

  it("switches every section to the last 7 days and keeps the period in the address", async () => {
    const user = userEvent.setup()
    const router = await renderAnalytics()

    await user.click(await screen.findByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_7_DAYS) }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe(`?range=${TIME_RANGE.LAST_7_DAYS}`)
    })

    expect(viewsShown()).toBe(String(WEEK_VIEWS))
    expect(within(screen.getByRole("table", { name: labels.traffic.series })).getAllByRole("row")).toHaveLength(7)

    await user.click(screen.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_30_DAYS) }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe("")
    })
  })
})

describe("admin analytics skeleton", () => {
  it("renders the skeleton of the analytics page", () => {
    const page = markupOf(<AdminAnalyticsPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path: ROUTES.ADMIN.ANALYTICS, routeTree }), ui: <AdminPending /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })
})
