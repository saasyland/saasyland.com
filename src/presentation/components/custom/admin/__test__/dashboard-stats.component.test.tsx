import type { QueryClient, QueryKey } from "@tanstack/react-query"
import { CatchBoundary } from "@tanstack/react-router"
import { screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { startPageLeaving } from "~/src/platform/__test__/fixtures/page-leaving"
import { present } from "~/src/platform/testing/lib/present"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { type Period, TIME_BUCKET, TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"
import { newSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-new-subscribers"
import type { Order } from "~/src/modules/order/order.types"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { MISSING_CHUNK } from "~/src/lib/__test__/fixtures/stale-build"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { DASHBOARD_STATS, DashboardStats } from "~/src/presentation/components/custom/admin/dashboard/stats"
import { DashboardStatsPending } from "~/src/presentation/components/custom/admin/dashboard/stats-pending"
import { DefaultError } from "~/src/presentation/components/custom/default-error"

import authDashboardMessages from "~/messages/en-US/dashboard.auth.json"
import coursesDashboardMessages from "~/messages/en-US/dashboard.courses.json"
import newsletterDashboardMessages from "~/messages/en-US/dashboard.newsletter.json"
import paymentsDashboardMessages from "~/messages/en-US/dashboard.payments.json"
import dashboardMessages from "~/messages/en-US/pages.admin.dashboard.json"

interface Trends {
  readonly learners: readonly [number, number]
  readonly orders: Order["currencyRevenue"][]
  readonly signups: readonly [number, number]
  readonly subscribers: readonly [number, number]
}

interface CurrencyFigures {
  readonly code: Order["currencyRevenue"]["currency"]
  readonly net: number
  readonly orders: number
  readonly previous: number
}

const currency = ({ code, net, orders, previous }: CurrencyFigures): Order["currencyRevenue"] => ({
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
  readonly period: Period
  readonly queryClient: QueryClient
  readonly trends: Trends
}): void => {
  const [currentSignups, previousSignups] = signups
  const [currentLearners, previousLearners] = learners
  const [currentSubscribers, previousSubscribers] = subscribers

  queryClient.setQueryData(revenueQuery({ period }).queryKey, { bucket: TIME_BUCKET.DAY, currencies: orders })
  queryClient.setQueryData(userSignupsQuery({ period }).queryKey, {
    bucket: TIME_BUCKET.DAY,
    points: [],
    previous: { points: [], total: previousSignups },
    total: currentSignups,
  })
  queryClient.setQueryData(newLearnersQuery({ period }).queryKey, { current: currentLearners, previous: previousLearners })
  queryClient.setQueryData(newSubscribersQuery({ period }).queryKey, { current: currentSubscribers, previous: previousSubscribers })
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
  vi.restoreAllMocks()
  sessionStorage.clear()
})

describe("the dashboard's figures", () => {
  it("shows each figure of the period with its change against the period before it, up, down, unchanged or new", () => {
    const queryClient = adminQueryClient()
    seed({
      period: TIME_RANGE.LAST_30_DAYS,
      queryClient,
      trends: {
        learners: [5, 0],
        orders: [
          currency({ code: DEFAULT_CURRENCY_CODE, net: 300, orders: 3, previous: 200 }),
          currency({ code: "EUR", net: 50, orders: 1, previous: 0 }),
        ],
        signups: [12, 12],
        subscribers: [0, 0],
      },
    })
    renderAdmin({ queryClient, ui: <DashboardStats period={TIME_RANGE.LAST_30_DAYS} /> })

    expect(tile(paymentsDashboardMessages.netRevenue)).toHaveTextContent("$300.00")
    expect(tile(paymentsDashboardMessages.netRevenue)).toHaveTextContent("+50%vs previous 30 days")
    expect(tile(paymentsDashboardMessages.paidOrders)).toHaveTextContent("4")
    expect(tile(paymentsDashboardMessages.paidOrders)).toHaveTextContent("-33%vs previous 30 days")
    expect(tile(authDashboardMessages.signups.title)).toHaveTextContent("No change vs previous 30 days")
    expect(tile(coursesDashboardMessages.newLearners)).toHaveTextContent("None in the previous 30 days")
    expect(tile(newsletterDashboardMessages.newSubscribers)).toHaveTextContent("0None in the previous 30 days")
    expect(screen.getByRole("link", { name: paymentsDashboardMessages.netRevenue })).toHaveAttribute("href", "/admin/orders")
  })

  it("counts in the store's currency when nothing sold in either period, and names the length of the period it compares", () => {
    const queryClient = adminQueryClient()
    seed({ period: TIME_RANGE.LAST_7_DAYS, queryClient, trends: { learners: [2, 4], orders: [], signups: [1, 0], subscribers: [3, 1] } })
    renderAdmin({ queryClient, ui: <DashboardStats period={TIME_RANGE.LAST_7_DAYS} /> })

    expect(tile(paymentsDashboardMessages.netRevenue)).toHaveTextContent("$0.00None in the previous 7 days")
    expect(tile(coursesDashboardMessages.newLearners)).toHaveTextContent("-50%vs previous 7 days")
    expect(tile(newsletterDashboardMessages.newSubscribers)).toHaveTextContent("+200%vs previous 7 days")
  })

  it("turns a figure whose source fails into unavailable and keeps the others", () => {
    const queryClient = adminQueryClient()
    queryClient.setDefaultOptions({ queries: { ...queryClient.getDefaultOptions().queries, retryOnMount: false } })
    seed({ period: TIME_RANGE.LAST_90_DAYS, queryClient, trends: { learners: [1, 1], orders: [], signups: [1, 1], subscribers: [1, 1] } })
    failFigure({ error: new Error("D1 unavailable"), query: newLearnersQuery({ period: TIME_RANGE.LAST_90_DAYS }), queryClient })
    vi.spyOn(console, "error").mockReturnValue()
    renderAdmin({ queryClient, ui: <DashboardStats period={TIME_RANGE.LAST_90_DAYS} /> })

    expect(within(tile(coursesDashboardMessages.newLearners)).getByRole("definition")).toHaveTextContent(dashboardMessages.unavailable.stat)
    expect(tile(newsletterDashboardMessages.newSubscribers)).toHaveTextContent("No change vs previous 90 days")
  })

  it("hands a figure whose code a newer deploy removed to DefaultError, which loads the page again", () => {
    startPageLeaving()
    const queryClient = adminQueryClient()
    queryClient.setDefaultOptions({ queries: { ...queryClient.getDefaultOptions().queries, retryOnMount: false } })
    failFigure({ error: MISSING_CHUNK, query: userSignupsQuery({ period: TIME_RANGE.LAST_90_DAYS }), queryClient })
    vi.spyOn(console, "error").mockReturnValue()
    const { container } = renderAdmin({
      queryClient,
      ui: (
        <CatchBoundary errorComponent={DefaultError} getResetKey={() => "page"}>
          <DashboardStats period={TIME_RANGE.LAST_90_DAYS} />
        </CatchBoundary>
      ),
    })

    expect(container.querySelector("[data-slot=default-error]")).toHaveAttribute("aria-busy", "true")
    expect(Object.keys(sessionStorage).filter((key) => key.startsWith("stale-build-reload:"))).toHaveLength(1)
    expect(screen.queryByText(dashboardMessages.unavailable.stat)).not.toBeInTheDocument()
  })

  it("shows an editor only the figures their role may read, in the page and its skeleton", () => {
    const queryClient = adminQueryClient()
    queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: ROLE_CODES.EDITOR }))
    seed({ period: TIME_RANGE.LAST_30_DAYS, queryClient, trends: { learners: [1, 0], orders: [], signups: [0, 0], subscribers: [1, 0] } })
    renderAdmin({ queryClient, ui: <DashboardStats period={TIME_RANGE.LAST_30_DAYS} /> })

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
