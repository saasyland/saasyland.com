import type { ReactElement } from "react"

import { type QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createRootRoute, createRoute, defaultStringifySearch } from "@tanstack/react-router"
import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { beforeAll, describe, expect, it } from "vite-plus/test"

import { AriaProvider } from "~/src/providers/aria-provider"

import { trafficQuery } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"
import type { AnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.types"
import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { churnQuery } from "~/src/modules/order/use-cases/get-churn"
import { salesFunnelQuery } from "~/src/modules/order/use-cases/get-sales-funnel"

import { present } from "~/src/lib/testing/lib/present"
import { createTestRouter } from "~/src/lib/testing/render/render"

import { adminMessages, adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import {
  analyticsChurn,
  analyticsSalesFunnel,
  analyticsTraffic,
} from "~/src/presentation/components/custom/admin/analytics/__test__/fixtures/analytics"
import { BuyerRetention } from "~/src/presentation/components/custom/admin/analytics/buyer-retention"
import { ChurnFigures } from "~/src/presentation/components/custom/admin/analytics/churn-figures"
import { SalesFunnel } from "~/src/presentation/components/custom/admin/analytics/sales-funnel"
import { TrafficBreakdown } from "~/src/presentation/components/custom/admin/analytics/traffic-breakdown"
import { TrafficOverview } from "~/src/presentation/components/custom/admin/analytics/traffic-overview"
import { TimeSeriesBars } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

import countries from "~/messages/en-US/countries.json"
import labels from "~/messages/en-US/pages.admin.analytics.json"
import { ROUTES } from "~/src/routes"

beforeAll(() => TimeSeriesBars.preload?.())

const RANGE = TIME_SERIES.RANGE.LAST_30_DAYS

const renderAnalytics = async ({
  queryClient = adminQueryClient(),
  ui,
}: {
  readonly queryClient?: QueryClient
  readonly ui: ReactElement
}) => {
  const root = createRootRoute()
  const analytics = createRoute({ component: () => ui, getParentRoute: () => root, path: ROUTES.ADMIN.ANALYTICS })
  const router = createTestRouter({
    path: `${ROUTES.ADMIN.ANALYTICS}${defaultStringifySearch({ breakdown: ANALYTICS.TRAFFIC.BREAKDOWN.PAGES, range: RANGE })}`,
    routeTree: root.addChildren([analytics]),
  })
  const view = render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale={I18N.SUPPORTED_LOCALE.EN_US} messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RouterProvider InnerWrap={AriaProvider} router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())

  return view
}

const withTraffic = (traffic: AnalyticsEngine["traffic"]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(trafficQuery({ range: RANGE }).queryKey, traffic)

  return queryClient
}

const figureOf = (term: string): string =>
  matchedText(screen.getByText(term, { exact: true, selector: "dt" }).nextElementSibling?.textContent ?? "")

const cellsOf = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole("cell")
    .map((cell) => cell.textContent)

const bodyRows = (): HTMLElement[] => within(screen.getByRole("table")).getAllByRole("row").slice(1)

describe("traffic overview", () => {
  it("shows the page views and visits of the period and the page views per day", async () => {
    await renderAnalytics({ ui: <TrafficOverview /> })

    expect(screen.getByRole("heading", { level: 2, name: labels.traffic.title })).toBeVisible()
    expect(figureOf(labels.traffic.views)).toBe("1,234")
    expect(figureOf(labels.traffic.visits)).toBe("456")

    const days = within(screen.getByRole("table", { name: labels.traffic.series })).getAllByRole("row")

    expect(days).toHaveLength(30)
    expect(days.at(-1)).toHaveTextContent("1,234")
  })

  it("says when no page was viewed in the period", async () => {
    await renderAnalytics({ queryClient: withTraffic(analyticsTraffic({ range: RANGE, views: 0 })), ui: <TrafficOverview /> })

    expect(screen.getByText(labels.traffic.empty)).toBeVisible()
    expect(screen.queryByRole("table")).toBeNull()
  })

  it("explains that the counts need a token and links to the setup", async () => {
    await renderAnalytics({ queryClient: withTraffic({ outcome: READ_OUTCOME.UNCONFIGURED }), ui: <TrafficOverview /> })

    expect(screen.getByText(labels.traffic.unconfigured)).toBeVisible()
    expect(screen.getByRole("link", { name: labels.traffic.setUp })).toHaveAttribute("href", ROUTES.DOCS.FEATURES.ANALYTICS)
  })

  it("says when Cloudflare did not answer, without the setup link", async () => {
    await renderAnalytics({ queryClient: withTraffic({ outcome: READ_OUTCOME.UNAVAILABLE }), ui: <TrafficOverview /> })

    expect(screen.getByText(labels.traffic.unavailable)).toBeVisible()
    expect(screen.queryByRole("link")).toBeNull()
  })
})

describe("traffic breakdown", () => {
  it("lists the top pages, then the sources and countries of the visits in their own tabs", async () => {
    const user = userEvent.setup()
    await renderAnalytics({ ui: <TrafficBreakdown /> })

    expect(screen.getByRole("tab", { name: labels.pages.title })).toHaveAttribute("aria-selected", "true")
    expect(bodyRows().map((row) => cellsOf(row))).toStrictEqual([
      ["/", "800"],
      [ROUTES.DOCS.INDEX, "434"],
    ])

    await user.click(screen.getByRole("tab", { name: labels.sources.title }))
    await screen.findByRole("tab", { name: labels.sources.title, selected: true })

    expect(bodyRows().map((row) => cellsOf(row))).toStrictEqual([
      ["newsletter", "launch", "200"],
      [labels.sources.direct, labels.sources.noCampaign, "76"],
    ])

    await user.click(screen.getByRole("tab", { name: labels.countries.title }))
    await screen.findByRole("tab", { name: labels.countries.title, selected: true })

    expect(bodyRows().map((row) => cellsOf(row))).toStrictEqual([
      [countries.PL, "300"],
      [labels.countries.unknown, "36"],
    ])
  })

  it("shows nothing while the counts are not available", async () => {
    const { container } = await renderAnalytics({
      queryClient: withTraffic({ outcome: READ_OUTCOME.UNCONFIGURED }),
      ui: <TrafficBreakdown />,
    })

    expect(container).toBeEmptyDOMElement()
  })
})

const stepsOf = (): (string | null)[] =>
  within(screen.getByRole("list"))
    .getAllByRole("listitem")
    .map((step) => step.textContent)

describe("sales funnel", () => {
  it("lists every step from visits to generated projects with its share of the step before", async () => {
    await renderAnalytics({ ui: <SalesFunnel /> })

    expect(screen.getByRole("heading", { level: 2, name: labels.funnel.title })).toBeVisible()
    expect(stepsOf()).toStrictEqual([
      `${labels.funnel.steps.visits}456`,
      `${labels.funnel.steps.signUps}215% of the step before`,
      `${labels.funnel.steps.accounts}1467% of the step before`,
      `${labels.funnel.steps.verified}1286% of the step before`,
      `${labels.funnel.steps.checkouts}975% of the step before`,
      `${labels.funnel.steps.orders}667% of the step before`,
      `${labels.funnel.steps.activated}467% of the step before`,
      `${labels.funnel.steps.generated}375% of the step before`,
    ])
    expect(screen.getByRole("progressbar", { name: labels.funnel.steps.visits })).toHaveAttribute("aria-valuemax", "456")
  })

  it("leaves the steps the Worker counts out when its counts are not available, and shows no share after a step of zero", async () => {
    const queryClient = withTraffic({ outcome: READ_OUTCOME.UNCONFIGURED })
    queryClient.setQueryData(salesFunnelQuery({ range: RANGE }).queryKey, analyticsSalesFunnel({ accounts: 0, verified: 0 }))
    await renderAnalytics({ queryClient, ui: <SalesFunnel /> })

    expect(stepsOf()).toStrictEqual([
      `${labels.funnel.steps.visits}${labels.funnel.notCounted}`,
      `${labels.funnel.steps.signUps}${labels.funnel.notCounted}`,
      `${labels.funnel.steps.accounts}0`,
      `${labels.funnel.steps.verified}0`,
      `${labels.funnel.steps.checkouts}${labels.funnel.notCounted}`,
      `${labels.funnel.steps.orders}6`,
      `${labels.funnel.steps.activated}467% of the step before`,
      `${labels.funnel.steps.generated}375% of the step before`,
    ])
  })
})

describe("buyer retention", () => {
  it("lists each month's licences with the share activated, used and still active", () => {
    renderAdmin({ ui: <BuyerRetention /> })

    expect(screen.getByRole("heading", { level: 2, name: labels.retention.title })).toBeVisible()

    const [newest, older] = bodyRows()

    expect(cellsOf(present(newest))).toStrictEqual(["January 2025", "4", "3 (75%)", "2 (50%)", "4 (100%)"])
    expect(cellsOf(present(older))).toStrictEqual(["December 2024", "0", "0", "0", "0"])
  })
})

describe("subscription churn", () => {
  it("shows the subscription churn, the subscriptions set to cancel and the refund rate of the period", async () => {
    await renderAnalytics({ ui: <ChurnFigures /> })

    expect(figureOf(labels.churn.subscriptions)).toBe("13%1 of 8 subscriptions active at the start ended")
    expect(figureOf(labels.churn.cancelling)).toBe(`2${labels.churn.cancellingDetail}`)
    expect(figureOf(labels.churn.refunds)).toBe("0%0 of 6 orders placed in this period were refunded")
  })

  it("says there is no base for a rate without subscriptions or orders", async () => {
    const queryClient = adminQueryClient()
    queryClient.setQueryData(churnQuery({ range: RANGE }).queryKey, analyticsChurn({ activeAtStart: 0, churned: 0, orders: 0 }))
    await renderAnalytics({ queryClient, ui: <ChurnFigures /> })

    expect(figureOf(labels.churn.subscriptions)).toBe(`${labels.churn.noBase}0 of 0 subscriptions active at the start ended`)
    expect(figureOf(labels.churn.refunds)).toBe(`${labels.churn.noBase}0 of 0 orders placed in this period were refunded`)
  })
})
