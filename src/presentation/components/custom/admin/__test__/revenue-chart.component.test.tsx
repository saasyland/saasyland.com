import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, beforeEach, describe, expect, it } from "vite-plus/test"

import { reportElementSize } from "~/src/platform/testing/lib/resize-observer"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { type Period, TIME_BUCKET, TIME_RANGE, type TimeBucket } from "~/src/modules/_core/constants/time-series"
import { pointsOf, previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import type { Order } from "~/src/modules/order/order.types"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixture-date"
import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { TimeSeriesBars } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"
import { RevenueChart } from "~/src/presentation/components/custom/admin/payments/revenue-chart"

import dashboardMessages from "~/messages/en-US/dashboard.payments.json"

const CHART_SIZE = { height: 200, width: 320 } as const

beforeAll(() => TimeSeriesBars.preload?.())

beforeEach(() => {
  reportElementSize(CHART_SIZE)
})

const labels = dashboardMessages.revenue

const lastDay = ({ period, value }: { readonly period: Period; readonly value: number }): Order["currencyRevenue"]["points"] => {
  const series = timeSeries({ now: fixtureDate, range: period })
  const [lastDayStart] = series.starts.toReversed()

  return pointsOf({ series, values: new Map([[lastDayStart?.toISOString().slice(0, 10) ?? "", value]]) })
}

const firstDayBefore = ({ period, value }: { readonly period: Period; readonly value: number }): Order["currencyRevenue"]["points"] => {
  const series = previousTimeSeries({ now: fixtureDate, range: period })
  const [firstDayStart] = series.starts

  return pointsOf({ series, values: new Map([[firstDayStart?.toISOString().slice(0, 10) ?? "", value]]) })
}

const currencyRevenue = ({
  overrides = {},
  period,
}: {
  readonly overrides?: Partial<Order["currencyRevenue"]>
  readonly period: Period
}): Order["currencyRevenue"] => ({
  currency: DEFAULT_CURRENCY_CODE,
  gross: 397,
  net: 249,
  orders: 3,
  points: lastDay({ period, value: 199 }),
  previous: { net: 99, orders: 1, points: firstDayBefore({ period, value: 99 }) },
  refunded: 148,
  ...overrides,
})

const revenue = ({
  bucket,
  currencies,
}: {
  readonly bucket: TimeBucket
  readonly currencies: Order["currencyRevenue"][]
}): Order["revenue"] => ({ bucket, currencies })

const renderChart = ({ data, period = TIME_RANGE.LAST_30_DAYS }: { readonly data: Order["revenue"]; readonly period?: Period }) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(revenueQuery({ period }).queryKey, data)

  return renderAdmin({ queryClient, ui: <RevenueChart period={period} /> })
}

const valueTicks = (container: HTMLElement) =>
  [...container.querySelectorAll(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value")].map(({ textContent }) => textContent)

const figure = (name: string): string | null | undefined =>
  screen.getByText(name, { selector: "dt" }).parentElement?.querySelector("dd")?.textContent

describe("revenue panel", () => {
  it("says so when no order was paid in the period or the one before, and draws no chart", () => {
    renderChart({ data: revenue({ bucket: TIME_BUCKET.DAY, currencies: [] }) })

    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
    expect(screen.getByText(labels.empty.title)).toBeVisible()
    expect(screen.getByText(labels.empty.description)).toBeVisible()
    expect(screen.queryByRole("tablist")).toBeNull()
    expect(screen.queryByRole("table")).toBeNull()
    expect(screen.getByRole("link", { name: `View all: ${labels.title}` })).toHaveAttribute("href", "/admin/orders")
  })

  it("shows each currency's revenue after refunds, its orders and its refunds, and lists every day beside the day of the period before", async () => {
    renderChart({
      data: revenue({
        bucket: TIME_BUCKET.DAY,
        currencies: [
          currencyRevenue({ period: TIME_RANGE.LAST_30_DAYS }),
          currencyRevenue({
            overrides: { currency: "EUR", gross: 719.2, net: 719.2, orders: 1, refunded: 0 },
            period: TIME_RANGE.LAST_30_DAYS,
          }),
        ],
      }),
    })

    const tabs = within(screen.getByRole("tablist", { name: labels.currencies })).getAllByRole("tab")

    expect(tabs.map((tab) => tab.textContent)).toStrictEqual(["USD", "EUR"])
    expect(figure(labels.net)).toBe("$249.00")
    expect(figure(labels.orders)).toBe("3")
    expect(figure(labels.refunded)).toBe("$148.00")

    const table = screen.getByRole("table", { name: labels.series })

    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toStrictEqual([labels.series, "Previous 30\u00A0days"])

    const days = within(table).getAllByRole("row").slice(1)
    const [earliestDay] = days
    const [latestDay] = days.toReversed()

    expect(days).toHaveLength(30)
    expect(latestDay).toHaveTextContent("Jan 1, 2025$199.00$0.00")
    expect(earliestDay).toHaveTextContent("Dec 3, 2024$0.00$99.00")
    expect(screen.getAllByText("Previous 30 days", { ignore: "th" })).not.toHaveLength(0)

    await userEvent.click(screen.getByRole("tab", { name: "EUR" }))

    expect(figure(labels.net)).toBe("€719.20")
    expect(figure(labels.refunded)).toBe("€0.00")
  })

  it("labels the value axis in the store currency, in compact notation", () => {
    const sales = currencyRevenue({
      overrides: { points: lastDay({ period: TIME_RANGE.LAST_30_DAYS, value: 1500 }) },
      period: TIME_RANGE.LAST_30_DAYS,
    })
    const { container } = renderChart({ data: revenue({ bucket: TIME_BUCKET.DAY, currencies: [sales] }) })

    expect(valueTicks(container)).toStrictEqual(["$0", "$400", "$800", "$1.2K", "$1.6K"])
  })

  it("draws a day for each of the last 90 days and names the 90 before them", () => {
    renderChart({
      data: revenue({ bucket: TIME_BUCKET.DAY, currencies: [currencyRevenue({ period: TIME_RANGE.LAST_90_DAYS })] }),
      period: TIME_RANGE.LAST_90_DAYS,
    })

    const days = within(screen.getByRole("table", { name: labels.series }))
      .getAllByRole("row")
      .slice(1)

    expect(days).toHaveLength(90)
    expect(screen.getByRole("columnheader", { name: /^Previous 90\sdays$/u })).toBeInTheDocument()
  })
})
