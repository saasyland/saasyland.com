import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { TIME_BUCKET, TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { bucketKey, pointsOf, timeSeries } from "~/src/modules/_core/utils/time-series"

import { TimeSeriesBars, TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

const NOW = new Date("2026-11-20T12:00:00.000Z")
const SERIES = timeSeries({ now: NOW, range: TIME_RANGE.LAST_7_DAYS })
const CHART = { height: 200, width: 320 } as const

beforeAll(() => TimeSeriesBars.preload?.())

afterEach(() => vi.restoreAllMocks())

describe("time series chart", () => {
  it("shows the hovered day's value with the panel's own formatter", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect(CHART))
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(CHART.width)
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(CHART.height)
    const points = pointsOf({
      series: SERIES,
      values: new Map(SERIES.starts.map((start, index) => [bucketKey({ bucket: SERIES.bucket, start }), index + 1])),
    })
    const { container } = render(
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={{}} timeZone={I18N.DEFAULT_TIMEZONE}>
        <TimeSeriesChart
          bucket={TIME_BUCKET.DAY}
          formatTick={(value) => `tick ${String(value)}`}
          formatValue={(value) => `${String(value)} sign-ups`}
          label="New users"
          points={points}
        />
      </IntlProvider>,
    )

    const surface = container.querySelector(".recharts-wrapper")
    if (!surface) {
      throw new Error("The chart rendered no surface")
    }

    fireEvent.mouseMove(surface, { clientX: CHART.width - 1, clientY: CHART.height / 2 })

    await waitFor(() => {
      expect(screen.getByText("7 sign-ups", { ignore: "td" })).toBeInTheDocument()
    })
  })

  it("draws the period before as a dashed line, names both series in the legend and the tooltip, and lists a day it lacks as zero", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect(CHART))
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(CHART.width)
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(CHART.height)
    const points = pointsOf({
      series: SERIES,
      values: new Map(SERIES.starts.map((start, index) => [bucketKey({ bucket: SERIES.bucket, start }), index + 1])),
    })
    const before = points.map(({ start, value }) => ({ start, value: value * 10 }))
    const { container, rerender } = render(
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={{}} timeZone={I18N.DEFAULT_TIMEZONE}>
        <TimeSeriesChart
          bucket={TIME_BUCKET.DAY}
          formatTick={String}
          formatValue={(value) => `${String(value)} sign-ups`}
          label="New users"
          points={points}
          previous={{ label: "Previous 7 days", points: before }}
        />
      </IntlProvider>,
    )

    const surface = container.querySelector(".recharts-wrapper")
    if (!surface) {
      throw new Error("The chart rendered no surface")
    }

    fireEvent.mouseMove(surface, { clientX: CHART.width - 1, clientY: CHART.height / 2 })

    await waitFor(() => {
      expect(screen.getByText("70 sign-ups", { ignore: "td" })).toBeInTheDocument()
    })
    expect(screen.getByText("7 sign-ups", { ignore: "td" })).toBeInTheDocument()
    expect(container.querySelector(".recharts-line-curve")).toHaveAttribute("stroke-dasharray", "4 4")

    rerender(
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={{}} timeZone={I18N.DEFAULT_TIMEZONE}>
        <TimeSeriesChart
          bucket={TIME_BUCKET.DAY}
          formatTick={String}
          formatValue={(value) => `${String(value)} sign-ups`}
          label="New users"
          points={points}
          previous={{ label: "Previous 7 days", points: before.slice(0, -1) }}
        />
      </IntlProvider>,
    )

    const rows = within(screen.getByRole("table", { name: "New users" })).getAllByRole("row")
    expect(rows.at(0)).toHaveTextContent("New usersPrevious 7 days")
    expect(rows.at(-1)).toHaveTextContent("Nov 20, 20267 sign-ups0 sign-ups")
  })
})
