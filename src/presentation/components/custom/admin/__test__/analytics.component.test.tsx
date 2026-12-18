import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, describe, expect, it } from "vite-plus/test"

import { ANALYTICS_STATUS } from "~/src/integrations/cloudflare/analytics-engine.constants"
import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { churnQuery } from "~/src/modules/order/use-cases/get-churn"
import { salesFunnelQuery } from "~/src/modules/order/use-cases/get-sales-funnel"

import { type Traffic, trafficQuery } from "~/src/lib/analytics"

import {
  analyticsChurn,
  analyticsSalesFunnel,
  analyticsTraffic,
} from "~/src/presentation/components/custom/admin/__test__/analytics.fixtures"
import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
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

const RANGE = TIME_RANGE.LAST_30_DAYS

const withTraffic = (traffic: Traffic) => {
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
  it("shows the page views and visits of the period and the page views per day", () => {
    renderAdmin({ ui: <TrafficOverview range={RANGE} /> })

    expect(screen.getByRole("heading", { level: 2, name: labels.traffic.title })).toBeVisible()
    expect(figureOf(labels.traffic.views)).toBe("1,234")
    expect(figureOf(labels.traffic.visits)).toBe("456")
    const days = within(screen.getByRole("table", { name: labels.traffic.series })).getAllByRole("row")
    expect(days).toHaveLength(30)
    expect(days.at(-1)).toHaveTextContent("1,234")
  })

  it("says when no page was viewed in the period", () => {
    renderAdmin({ queryClient: withTraffic(analyticsTraffic({ range: RANGE, views: 0 })), ui: <TrafficOverview range={RANGE} /> })

    expect(screen.getByText(labels.traffic.empty)).toBeVisible()
    expect(screen.queryByRole("table")).toBeNull()
  })

  it("explains that the counts need a token and links to the setup", () => {
    renderAdmin({ queryClient: withTraffic({ status: ANALYTICS_STATUS.UNCONFIGURED }), ui: <TrafficOverview range={RANGE} /> })

    expect(screen.getByText(labels.traffic.unconfigured)).toBeVisible()
    expect(screen.getByRole("link", { name: labels.traffic.setUp })).toHaveAttribute("href", ROUTES.DOCS.FEATURES.ANALYTICS)
  })

  it("says when Cloudflare did not answer, without the setup link", () => {
    renderAdmin({ queryClient: withTraffic({ status: ANALYTICS_STATUS.UNAVAILABLE }), ui: <TrafficOverview range={RANGE} /> })

    expect(screen.getByText(labels.traffic.unavailable)).toBeVisible()
    expect(screen.queryByRole("link")).toBeNull()
  })
})

describe("traffic breakdown", () => {
  it("lists the top pages, then the sources and countries of the visits in their own tabs", async () => {
    const user = userEvent.setup()
    renderAdmin({ ui: <TrafficBreakdown range={RANGE} /> })

    expect(screen.getByRole("tab", { name: labels.pages.title })).toHaveAttribute("aria-selected", "true")
    expect(bodyRows().map((row) => cellsOf(row))).toStrictEqual([
      ["/", "800"],
      ["/docs", "434"],
    ])

    await user.click(screen.getByRole("tab", { name: labels.sources.title }))
    expect(bodyRows().map((row) => cellsOf(row))).toStrictEqual([
      ["newsletter", "launch", "200"],
      [labels.sources.direct, labels.sources.noCampaign, "76"],
    ])

    await user.click(screen.getByRole("tab", { name: labels.countries.title }))
    expect(bodyRows().map((row) => cellsOf(row))).toStrictEqual([
      [countries.PL, "300"],
      [labels.countries.unknown, "36"],
    ])
  })

  it("shows nothing while the counts are not available", () => {
    const { container } = renderAdmin({
      queryClient: withTraffic({ status: ANALYTICS_STATUS.UNCONFIGURED }),
      ui: <TrafficBreakdown range={RANGE} />,
    })

    expect(container).toBeEmptyDOMElement()
  })
})

const stepsOf = (): (string | null)[] =>
  within(screen.getByRole("list"))
    .getAllByRole("listitem")
    .map((step) => step.textContent)

describe("sales funnel", () => {
  it("lists every step from visits to generated projects with its share of the step before", () => {
    renderAdmin({ ui: <SalesFunnel range={RANGE} /> })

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

  it("leaves the steps the Worker counts out when its counts are not available, and shows no share after a step of zero", () => {
    const queryClient = withTraffic({ status: ANALYTICS_STATUS.UNCONFIGURED })
    queryClient.setQueryData(salesFunnelQuery({ range: RANGE }).queryKey, analyticsSalesFunnel({ accounts: 0, verified: 0 }))
    renderAdmin({ queryClient, ui: <SalesFunnel range={RANGE} /> })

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
    expect(cellsOf(newest ?? document.body)).toStrictEqual(["January 2025", "4", "3 (75%)", "2 (50%)", "4 (100%)"])
    expect(cellsOf(older ?? document.body)).toStrictEqual(["December 2024", "0", "0", "0", "0"])
  })
})

describe("churn", () => {
  it("shows the subscription churn, the subscriptions set to cancel and the refund rate of the period", () => {
    renderAdmin({ ui: <ChurnFigures range={RANGE} /> })

    expect(figureOf(labels.churn.subscriptions)).toBe("13%1 of 8 subscriptions active at the start ended")
    expect(figureOf(labels.churn.cancelling)).toBe(`2${labels.churn.cancellingDetail}`)
    expect(figureOf(labels.churn.refunds)).toBe("0%0 of 6 orders placed in this period were refunded")
  })

  it("says there is no base for a rate without subscriptions or orders", () => {
    const queryClient = adminQueryClient()
    queryClient.setQueryData(churnQuery({ range: RANGE }).queryKey, analyticsChurn({ activeAtStart: 0, churned: 0, orders: 0 }))
    renderAdmin({ queryClient, ui: <ChurnFigures range={RANGE} /> })

    expect(figureOf(labels.churn.subscriptions)).toBe(`${labels.churn.noBase}0 of 0 subscriptions active at the start ended`)
    expect(figureOf(labels.churn.refunds)).toBe(`${labels.churn.noBase}0 of 0 orders placed in this period were refunded`)
  })
})
