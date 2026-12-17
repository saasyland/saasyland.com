import { screen, within } from "@testing-library/react"
import { beforeAll, describe, expect, it } from "vite-plus/test"

import { type Period, TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { bucketKey, pointsOf, previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixture-date"
import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { SignupsChart } from "~/src/presentation/components/custom/admin/dashboard/signups-chart"
import { TimeSeriesBars } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

import dashboardMessages from "~/messages/en-US/dashboard.auth.json"

beforeAll(() => TimeSeriesBars.preload?.())

const labels = dashboardMessages.signups

const signups = (period: Period, perDay: number, before: number) => {
  const series = timeSeries(period, fixtureDate)
  const previous = previousTimeSeries(period, fixtureDate)
  const points = pointsOf(series, new Map(series.starts.slice(-2).map((start) => [bucketKey(start, series.bucket), perDay])))
  const previousPoints = pointsOf(previous, new Map(previous.starts.slice(-1).map((start) => [bucketKey(start, previous.bucket), before])))

  return {
    bucket: series.bucket,
    points,
    previous: { points: previousPoints, total: before },
    total: points.reduce((total, { value }) => total + value, 0),
  }
}

const renderChart = (period: Period, perDay: number, before: number) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(userSignupsQuery({ period }).queryKey, signups(period, perDay, before))

  return renderAdmin(<SignupsChart period={period} />, { queryClient })
}

describe("new users panel", () => {
  it("counts the accounts created in the last 30 days and lists them by day beside the 30 before", () => {
    renderChart(TIME_RANGE.LAST_30_DAYS, 1, 3)

    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
    expect(screen.getByText("2 new users")).toBeVisible()
    const days = within(screen.getByRole("table", { name: labels.series }))
      .getAllByRole("row")
      .slice(1)
    expect(days).toHaveLength(30)
    expect(days.at(-1)).toHaveTextContent("Jan 1, 202513")
    expect(screen.getByRole("link", { name: `View all: ${labels.title}` })).toHaveAttribute("href", "/admin/users/all")
  })

  it("still draws a week without accounts when the week before had some", () => {
    renderChart(TIME_RANGE.LAST_7_DAYS, 0, 4)

    expect(screen.getByText("0 new users")).toBeVisible()
    expect(
      within(screen.getByRole("table", { name: labels.series }))
        .getAllByRole("row")
        .slice(1),
    ).toHaveLength(7)
  })

  it("says so when no account was created in the period or the one before", () => {
    renderChart(TIME_RANGE.LAST_90_DAYS, 0, 0)

    expect(screen.getByText(labels.empty.title)).toBeVisible()
    expect(screen.queryByRole("table")).toBeNull()
  })
})
