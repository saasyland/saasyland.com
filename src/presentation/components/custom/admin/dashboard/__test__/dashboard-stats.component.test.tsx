import type { QueryClient, QueryKey } from "@tanstack/react-query"
import { CatchBoundary } from "@tanstack/react-router"
import { screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"
import { newSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-new-subscribers"
import type { Order } from "~/src/modules/order/order.types"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { startPageLeaving } from "~/src/lib/browser/__test__/fixtures/page-leaving"
import { MISSING_CHUNK } from "~/src/lib/browser/__test__/fixtures/stale-build"
import { present } from "~/src/lib/testing/lib/present"

import { adminQueryClient, dashboardRouter, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { DASHBOARD_STATS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-stats"
import { DashboardStats } from "~/src/presentation/components/custom/admin/dashboard/stats"
import { DashboardStatsPending } from "~/src/presentation/components/custom/admin/dashboard/stats-pending"
import { DefaultError } from "~/src/presentation/components/custom/page/default-error"

import authDashboardMessages from "~/messages/en-US/dashboard.auth.json"
import coursesDashboardMessages from "~/messages/en-US/dashboard.courses.json"
import newsletterDashboardMessages from "~/messages/en-US/dashboard.newsletter.json"
import paymentsDashboardMessages from "~/messages/en-US/dashboard.payments.json"
import dashboardMessages from "~/messages/en-US/pages.admin.dashboard.json"
import { ROUTES } from "~/src/routes"

const currency = ({
  code,
  net,
  orders,
  previous,
}: {
  readonly code: Order["currencyRevenue"]["currency"]
  readonly net: number
  readonly orders: number
  readonly previous: number
}): Order["currencyRevenue"] => ({
  currency: code,
  gross: net,
  net,
  orders,
  points: [],
  previous: { net: previous, orders: orders + 1, points: [] },
  refunded: 0,
})

const seed = ({
  period,
  queryClient,
  trends: { learners, orders, signups, subscribers },
}: {
  readonly period: TimeSeries["period"]
  readonly queryClient: QueryClient
  readonly trends: {
    readonly learners: readonly [number, number]
    readonly orders: Order["currencyRevenue"][]
    readonly signups: readonly [number, number]
    readonly subscribers: readonly [number, number]
  }
}): void => {
  queryClient.setQueryData(revenueQuery({ period }).queryKey, { bucket: TIME_SERIES.BUCKET.DAY, currencies: orders })
  queryClient.setQueryData(userSignupsQuery({ period }).queryKey, {
    bucket: TIME_SERIES.BUCKET.DAY,
    points: [],
    previous: { points: [], total: signups[1] },
    total: signups[0],
  })
  queryClient.setQueryData(newLearnersQuery({ period }).queryKey, { current: learners[0], previous: learners[1] })
  queryClient.setQueryData(newSubscribersQuery({ period }).queryKey, { current: subscribers[0], previous: subscribers[1] })
}

const tile = (label: string): HTMLElement => {
  const link = screen.getByRole("link", { name: label })
  const element = present(link.closest("dt")?.parentElement)

  return element
}

const failFigure = ({
  error,
  query: { queryKey },
  queryClient,
}: {
  readonly error: Error
  readonly query: { readonly queryKey: QueryKey }
  readonly queryClient: QueryClient
}): void => {
  queryClient.removeQueries({ queryKey })
  queryClient.getQueryCache().build(queryClient, { queryKey }).setState({ error, fetchStatus: "idle", status: "error" })
}

afterEach(() => {
  sessionStorage.clear()
})

describe("the dashboard's figures", () => {
  it("shows each figure of the period with its change against the period before it, up, down, unchanged or new", () => {
    const queryClient = adminQueryClient()
    seed({
      period: TIME_SERIES.RANGE.LAST_30_DAYS,
      queryClient,
      trends: {
        learners: [5, 0],
        orders: [
          currency({ code: DEFAULT_CURRENCY.CODE, net: 300, orders: 3, previous: 200 }),
          currency({ code: TESTING.CURRENCY.EURO, net: 50, orders: 1, previous: 0 }),
        ],
        signups: [12, 12],
        subscribers: [0, 0],
      },
    })
    renderAdmin({ queryClient, router: dashboardRouter(TIME_SERIES.RANGE.LAST_30_DAYS), ui: <DashboardStats /> })

    expect(tile(paymentsDashboardMessages.netRevenue)).toHaveTextContent("$300.00")
    expect(tile(paymentsDashboardMessages.netRevenue)).toHaveTextContent("+50%vs previous 30 days")
    expect(tile(paymentsDashboardMessages.paidOrders)).toHaveTextContent("4")
    expect(tile(paymentsDashboardMessages.paidOrders)).toHaveTextContent("-33%vs previous 30 days")
    expect(tile(authDashboardMessages.signups.title)).toHaveTextContent("No change vs previous 30 days")
    expect(tile(coursesDashboardMessages.newLearners)).toHaveTextContent("None in the previous 30 days")
    expect(tile(newsletterDashboardMessages.newSubscribers)).toHaveTextContent("0None in the previous 30 days")
    expect(screen.getByRole("link", { name: paymentsDashboardMessages.netRevenue })).toHaveAttribute("href", ROUTES.ADMIN.ORDERS.INDEX)
  })

  it("counts in the store's currency when nothing sold in either period, and names the length of the period it compares", () => {
    const queryClient = adminQueryClient()
    seed({
      period: TIME_SERIES.RANGE.LAST_7_DAYS,
      queryClient,
      trends: { learners: [2, 4], orders: [], signups: [1, 0], subscribers: [3, 1] },
    })
    renderAdmin({ queryClient, router: dashboardRouter(TIME_SERIES.RANGE.LAST_7_DAYS), ui: <DashboardStats /> })

    expect(tile(paymentsDashboardMessages.netRevenue)).toHaveTextContent("$0.00None in the previous 7 days")
    expect(tile(coursesDashboardMessages.newLearners)).toHaveTextContent("-50%vs previous 7 days")
    expect(tile(newsletterDashboardMessages.newSubscribers)).toHaveTextContent("+200%vs previous 7 days")
  })

  it("turns a figure whose source fails into unavailable and keeps the others", () => {
    const queryClient = adminQueryClient()
    queryClient.setDefaultOptions({ queries: { ...queryClient.getDefaultOptions().queries, retryOnMount: false } })
    seed({
      period: TIME_SERIES.RANGE.LAST_90_DAYS,
      queryClient,
      trends: { learners: [1, 1], orders: [], signups: [1, 1], subscribers: [1, 1] },
    })
    failFigure({ error: new Error("D1 unavailable"), query: newLearnersQuery({ period: TIME_SERIES.RANGE.LAST_90_DAYS }), queryClient })
    vi.spyOn(console, "error").mockReturnValue()
    renderAdmin({ queryClient, router: dashboardRouter(TIME_SERIES.RANGE.LAST_90_DAYS), ui: <DashboardStats /> })

    expect(within(tile(coursesDashboardMessages.newLearners)).getByRole("definition")).toHaveTextContent(dashboardMessages.unavailable.stat)
    expect(tile(newsletterDashboardMessages.newSubscribers)).toHaveTextContent("No change vs previous 90 days")
  })

  it("hands a figure whose code a newer deploy removed to DefaultError, which loads the page again", () => {
    startPageLeaving()
    const queryClient = adminQueryClient()
    queryClient.setDefaultOptions({ queries: { ...queryClient.getDefaultOptions().queries, retryOnMount: false } })
    failFigure({ error: MISSING_CHUNK, query: userSignupsQuery({ period: TIME_SERIES.RANGE.LAST_90_DAYS }), queryClient })
    vi.spyOn(console, "error").mockReturnValue()
    const { container } = renderAdmin({
      queryClient,
      router: dashboardRouter(TIME_SERIES.RANGE.LAST_90_DAYS),
      ui: (
        <CatchBoundary errorComponent={DefaultError} getResetKey={() => "page"}>
          <DashboardStats />
        </CatchBoundary>
      ),
    })

    expect(container.querySelector("[data-slot=default-error]")).toHaveAttribute("aria-busy", "true")
    expect(Object.keys(sessionStorage).filter((key) => key.startsWith("stale-build-reload:"))).toHaveLength(1)
    expect(screen.queryByText(dashboardMessages.unavailable.stat)).not.toBeInTheDocument()
  })

  it("shows an editor only the figures their role may read, in the page and its skeleton", () => {
    const queryClient = adminQueryClient()
    queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: AUTH.ROLE.EDITOR }))
    seed({
      period: TIME_SERIES.RANGE.LAST_30_DAYS,
      queryClient,
      trends: { learners: [1, 0], orders: [], signups: [0, 0], subscribers: [1, 0] },
    })
    renderAdmin({ queryClient, router: dashboardRouter(TIME_SERIES.RANGE.LAST_30_DAYS), ui: <DashboardStats /> })

    expect(screen.getAllByRole("link").map((link) => link.textContent)).toStrictEqual([
      coursesDashboardMessages.newLearners,
      newsletterDashboardMessages.newSubscribers,
    ])

    const { container } = renderAdmin({ queryClient, ui: <DashboardStatsPending /> })

    expect(container.querySelectorAll(".gap-px > div")).toHaveLength(2)
  })

  it.each(I18N.SUPPORTED_LOCALES)("labels every figure in %s", (locale) => {
    const messages = getTestMessages(locale)

    for (const { label } of DASHBOARD_STATS) {
      expect(messages).toHaveProperty(label.split("."), expect.stringMatching(/\S/u))
    }
  })
})
