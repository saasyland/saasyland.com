import { act, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { pointsOf, previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { licenseCountsQuery } from "~/src/modules/license/use-cases/get-license-counts"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { reportElementSize } from "~/src/lib/testing/lib/element-size"
import { present } from "~/src/lib/testing/lib/present"
import { rangeLabel } from "~/src/lib/testing/lib/time-range-labels"
import { renderPage } from "~/src/lib/testing/render/page"

import { seedAdminQueries } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"
import { TimeSeriesBars } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

import authDashboardMessages from "~/messages/en-US/dashboard.auth.json"
import coursesDashboardMessages from "~/messages/en-US/dashboard.courses.json"
import licenseDashboardMessages from "~/messages/en-US/dashboard.license.json"
import paymentsDashboardMessages from "~/messages/en-US/dashboard.payments.json"
import navigationMessages from "~/messages/en-US/navigation.auth.json"
import dashboardMessages from "~/messages/en-US/pages.admin.dashboard.json"
import sidebarMessages from "~/messages/en-US/pages.admin.sidebar.json"
import { ROUTES } from "~/src/routes"

const renderDashboard = ({
  path = ROUTES.ADMIN.INDEX,
  signups = [],
}: { readonly path?: string; readonly signups?: readonly { readonly period: TimeSeries["period"]; readonly total: number }[] } = {}) =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path,

    seed: (queryClient) => {
      seedAdminQueries(queryClient)
      for (const { period, total } of signups) {
        const series = timeSeries({ now: fixtureDate, range: period })
        const values = new Map(series.starts.slice(-1).map((start) => [start, total]))
        const previous = pointsOf({ series: previousTimeSeries({ now: fixtureDate, range: period }), values: new Map() })

        queryClient.setQueryData(userSignupsQuery({ period }).queryKey, {
          bucket: series.bucket,
          points: pointsOf({ series, values }),
          previous: { points: previous, total: 0 },
          total,
        })
      }
    },
  })

const signupsComparison = () => screen.getByRole("link", { name: authDashboardMessages.signups.title }).closest("dt")?.nextElementSibling

beforeEach(() => {
  reportElementSize({ height: 200, width: 320 })
})

describe("admin dashboard", () => {
  it("lays out the figures, the full-width charts and the compact panels of the last 30 days", async () => {
    await renderDashboard()

    await expect(screen.findByRole("heading", { level: 1, name: dashboardMessages.metadata.title })).resolves.toBeVisible()
    expect(screen.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_30_DAYS) })).toBeChecked()
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toStrictEqual([
      paymentsDashboardMessages.revenue.title,
      authDashboardMessages.signups.title,
      dashboardMessages.activity.title,
      dashboardMessages.users.title,
      licenseDashboardMessages.unlicensedOrders.title,
      licenseDashboardMessages.licenses.title,
      coursesDashboardMessages.progress.title,
    ])
    expect(screen.getByRole("link", { name: paymentsDashboardMessages.netRevenue })).toBeVisible()
  })

  it("keeps the period in the address, without the default, and redraws every figure and chart for it", async () => {
    const { router, user } = await renderDashboard({
      signups: [
        { period: TIME_SERIES.DEFAULT_PERIOD, total: 4 },
        { period: TIME_SERIES.RANGE.LAST_7_DAYS, total: 2 },
      ],
    })

    await expect(screen.findByText("4 new users")).resolves.toBeVisible()

    await user.click(screen.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_7_DAYS) }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe(`?period=${TIME_SERIES.RANGE.LAST_7_DAYS}`)
    })

    expect(screen.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_7_DAYS) })).toBeChecked()

    const redrawn = await screen.findByText("2 new users")

    expect(redrawn).toBeVisible()
    expect(redrawn.closest("[aria-busy]")).toHaveAttribute("aria-busy", "false")
    expect(signupsComparison()).toHaveTextContent("None in the previous 7 days")

    await user.click(screen.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_30_DAYS) }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe("")
    })
  })

  it("opens on the period the address names", async () => {
    await renderDashboard({
      path: `${ROUTES.ADMIN.INDEX}?period=${TIME_SERIES.RANGE.LAST_90_DAYS}`,
      signups: [{ period: TIME_SERIES.RANGE.LAST_90_DAYS, total: 9 }],
    })

    await expect(screen.findByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_90_DAYS) })).resolves.toBeChecked()
    expect(screen.getByText("9 new users")).toBeVisible()
    expect(signupsComparison()).toHaveTextContent("None in the previous 90 days")
  })

  it("shows its skeleton until its loader finishes", async () => {
    const charts = Promise.withResolvers<undefined>()
    Object.assign(TimeSeriesBars, { preload: () => charts.promise })
    const { container, user } = await renderDashboard({ path: ROUTES.ADMIN.SETTINGS })
    const sidebar = within(screen.getByRole("navigation", { name: sidebarMessages.navigationLabel }))

    await user.click(sidebar.getByRole("link", { name: navigationMessages.admin.dashboard }))
    await waitFor(() => {
      expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    })
    const skeleton = present(container.querySelector<HTMLElement>('[aria-busy="true"]'))

    expect(within(skeleton).queryByRole("button")).toBeNull()

    await act(async () => {
      charts.resolve(undefined)
      await charts.promise
    })

    await expect(screen.findByRole("heading", { level: 1, name: dashboardMessages.metadata.title })).resolves.toBeVisible()
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
  })

  it("shows a panel that cannot load as unavailable and renders the rest of the dashboard", async () => {
    vi.spyOn(console, "error").mockReturnValue()
    vi.spyOn(licenseCountsQuery, "queryFn").mockRejectedValue(new Error("D1 unavailable"))
    await renderPage({
      account: { role: AUTH.ROLE.ADMIN },
      path: ROUTES.ADMIN.INDEX,

      seed: (queryClient) => {
        seedAdminQueries(queryClient)
        queryClient.removeQueries({ queryKey: licenseCountsQuery.queryKey })
      },
    })

    await expect(screen.findByText(dashboardMessages.unavailable.panel)).resolves.toBeVisible()
    expect(screen.queryByRole("heading", { level: 2, name: licenseDashboardMessages.licenses.title })).toBeNull()
    expect(screen.getByRole("heading", { level: 2, name: paymentsDashboardMessages.revenue.title })).toBeVisible()
    expect(screen.getByRole("heading", { level: 2, name: dashboardMessages.users.title })).toBeVisible()
  })
})
