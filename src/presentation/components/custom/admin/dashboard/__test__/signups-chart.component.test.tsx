import { screen, within } from "@testing-library/react"
import { beforeAll, describe, expect, it } from "vite-plus/test"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { pointsOf, previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { totalOf } from "~/src/lib/collections/total"

import { adminQueryClient, dashboardRouter, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"
import { SignupsChart } from "~/src/presentation/components/custom/admin/dashboard/signups-chart"
import { TimeSeriesBars } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

import dashboardMessages from "~/messages/en-US/dashboard.auth.json"
import { ROUTES } from "~/src/routes"

beforeAll(() => TimeSeriesBars.preload?.())

const labels = dashboardMessages.signups

const signups = ({
  before,
  perDay,
  period,
}: {
  readonly before: number
  readonly perDay: number
  readonly period: TimeSeries["period"]
}) => {
  const series = timeSeries({ now: fixtureDate, range: period })
  const previous = previousTimeSeries({ now: fixtureDate, range: period })
  const points = pointsOf({
    series,
    values: new Map(series.starts.slice(-2).map((start) => [start, perDay])),
  })
  const previousPoints = pointsOf({
    series: previous,
    values: new Map(previous.starts.slice(-1).map((start) => [start, before])),
  })

  return {
    bucket: series.bucket,
    points,
    previous: { points: previousPoints, total: before },
    total: totalOf({ rows: points, value: ({ value }) => value }),
  }
}

const renderChart = ({
  before,
  perDay,
  period,
}: {
  readonly before: number
  readonly perDay: number
  readonly period: TimeSeries["period"]
}) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(userSignupsQuery({ period }).queryKey, signups({ before, perDay, period }))

  return renderAdmin({ queryClient, router: dashboardRouter(period), ui: <SignupsChart /> })
}

describe("new users panel", () => {
  it("counts the accounts created in the last 30 days and lists them by day beside the 30 before", () => {
    renderChart({ before: 3, perDay: 1, period: TIME_SERIES.RANGE.LAST_30_DAYS })

    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
    expect(screen.getByText("2 new users")).toBeVisible()

    const days = within(screen.getByRole("table", { name: labels.series }))
      .getAllByRole("row")
      .slice(1)

    expect(days).toHaveLength(30)
    expect(days.at(-1)).toHaveTextContent("Jan 1, 202513")
    expect(screen.getByRole("link", { name: `View all: ${labels.title}` })).toHaveAttribute("href", ROUTES.ADMIN.USERS.ALL)
  })

  it("still draws a week without accounts when the week before had some", () => {
    renderChart({ before: 4, perDay: 0, period: TIME_SERIES.RANGE.LAST_7_DAYS })

    expect(screen.getByText("0 new users")).toBeVisible()
    expect(
      within(screen.getByRole("table", { name: labels.series }))
        .getAllByRole("row")
        .slice(1),
    ).toHaveLength(7)
  })

  it("says so when no account was created in the period or the one before", () => {
    renderChart({ before: 0, perDay: 0, period: TIME_SERIES.RANGE.LAST_90_DAYS })

    expect(screen.getByText(labels.empty.title)).toBeVisible()
    expect(screen.queryByRole("table")).toBeNull()
  })
})
