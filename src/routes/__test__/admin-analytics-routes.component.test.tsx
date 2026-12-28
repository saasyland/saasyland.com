import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { trafficQuery } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"

import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { rangeLabel } from "~/src/lib/testing/lib/time-range-labels"
import { renderPage } from "~/src/lib/testing/render/page"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { seedAdminQueries } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { analyticsTraffic } from "~/src/presentation/components/custom/admin/analytics/__test__/fixtures/analytics"
import { AdminAnalyticsPending } from "~/src/presentation/components/custom/admin/analytics/admin-analytics-pending"

import labels from "~/messages/en-US/pages.admin.analytics.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

const WEEK_VIEWS = 77

const renderAnalytics = () =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: ROUTES.ADMIN.ANALYTICS,

    seed: (queryClient) => {
      seedAdminQueries(queryClient)
      queryClient.setQueryData(
        trafficQuery({ range: TIME_SERIES.RANGE.LAST_7_DAYS }).queryKey,
        analyticsTraffic({ range: TIME_SERIES.RANGE.LAST_7_DAYS, views: WEEK_VIEWS }),
      )
    },
  })

const viewsShown = (): string | null | undefined =>
  screen.getByText(labels.traffic.views, { exact: true, selector: "dt" }).nextElementSibling?.textContent

describe("admin analytics", () => {
  it("shows the traffic, the funnel, buyer retention and churn of the last 30 days", async () => {
    await renderAnalytics()

    await expect(screen.findByRole("heading", { level: 1, name: labels.title })).resolves.toBeVisible()

    for (const title of [labels.traffic.title, labels.funnel.title, labels.retention.title, labels.churn.title]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeVisible()
    }

    expect(screen.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_30_DAYS) })).toBeChecked()
    expect(viewsShown()).toBe("1,234")
  })

  it("switches every section to the last 7 days and keeps the period in the address", async () => {
    const { router, user } = await renderAnalytics()

    await user.click(await screen.findByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_7_DAYS) }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe(`?range=${TIME_SERIES.RANGE.LAST_7_DAYS}`)
    })

    expect(viewsShown()).toBe(String(WEEK_VIEWS))
    expect(within(screen.getByRole("table", { name: labels.traffic.series })).getAllByRole("row")).toHaveLength(7)

    await user.click(screen.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_30_DAYS) }))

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
