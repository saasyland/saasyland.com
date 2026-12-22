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

const signups = ({ before, perDay, period }: { readonly before: number; readonly perDay: number; readonly period: Period }) => {
  const series = timeSeries({ now: fixtureDate, range: period })
  const previous = previousTimeSeries({ now: fixtureDate, range: period })
  const points = pointsOf({
    series,
    values: new Map(series.starts.slice(-2).map((start) => [bucketKey({ bucket: series.bucket, start }), perDay])),
  })
  const previousPoints = pointsOf({
    series: previous,
    values: new Map(previous.starts.slice(-1).map((start) => [bucketKey({ bucket: previous.bucket, start }), before])),
  })

  return {
    bucket: series.bucket,
    points,
    previous: { points: previousPoints, total: before },
    total: points.reduce((total, { value }) => total + value, 0),
  }
}

const renderChart = ({ before, perDay, period }: { readonly before: number; readonly perDay: number; readonly period: Period }) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(userSignupsQuery({ period }).queryKey, signups({ before, perDay, period }))

  return renderAdmin({ queryClient, ui: <SignupsChart period={period} /> })
}

describe("new users panel", () => {
  it("counts the accounts created in the last 30 days and lists them by day beside the 30 before", () => {
    renderChart({ before: 3, perDay: 1, period: TIME_RANGE.LAST_30_DAYS })

    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
    expect(screen.getByText("2 new users")).toBeVisible()

    const days = within(screen.getByRole("table", { name: labels.series }))
      .getAllByRole("row")
      .slice(1)

    const [latestDay] = days.toReversed()

    expect(days).toHaveLength(30)
    expect(latestDay).toHaveTextContent("Jan 1, 202513")
    expect(screen.getByRole("link", { name: `View all: ${labels.title}` })).toHaveAttribute("href", "/admin/users/all")
  })

  it("still draws a week without accounts when the week before had some", () => {
    renderChart({ before: 4, perDay: 0, period: TIME_RANGE.LAST_7_DAYS })

    expect(screen.getByText("0 new users")).toBeVisible()
    expect(
      within(screen.getByRole("table", { name: labels.series }))
        .getAllByRole("row")
        .slice(1),
    ).toHaveLength(7)
  })

  it("says so when no account was created in the period or the one before", () => {
    renderChart({ before: 0, perDay: 0, period: TIME_RANGE.LAST_90_DAYS })

    expect(screen.getByText(labels.empty.title)).toBeVisible()
    expect(screen.queryByRole("table")).toBeNull()
  })
})
