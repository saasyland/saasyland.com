import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { beforeAll, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { pointsOf, timeSeries } from "~/src/modules/_core/utils/time-series"

import { present } from "~/src/lib/testing/lib/present"

import { TimeSeriesBars, TimeSeriesChart } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

const NOW = new Date("2026-11-20T12:00:00.000Z")
const SERIES = timeSeries({ now: NOW, range: TIME_SERIES.RANGE.LAST_7_DAYS })
const CHART = { height: 200, width: 320 } as const

beforeAll(() => TimeSeriesBars.preload?.())

describe("time series chart", () => {
  it("shows the hovered day's value", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect(CHART))
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(CHART.width)
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(CHART.height)
    const points = pointsOf({
      series: SERIES,
      values: new Map(SERIES.starts.map((start, index) => [start, index + 1])),
    })
    const { container } = render(
      <IntlProvider formats={I18N.FORMATS} locale={I18N.SUPPORTED_LOCALE.EN_US} messages={{}} timeZone={I18N.DEFAULT_TIMEZONE}>
        <TimeSeriesChart bucket={TIME_SERIES.BUCKET.DAY} label="New users" points={points} />
      </IntlProvider>,
    )

    const surface = present(container.querySelector(".recharts-wrapper"))

    fireEvent.mouseMove(surface, { clientX: CHART.width - 1, clientY: CHART.height / 2 })

    await waitFor(() => {
      expect(screen.getByText("7", { ignore: "td" })).toBeInTheDocument()
    })
  })

  it("draws the period before as a dashed line, names both series in the legend and the tooltip, and lists a day it lacks as zero", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect(CHART))
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(CHART.width)
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(CHART.height)
    const points = pointsOf({
      series: SERIES,
      values: new Map(SERIES.starts.map((start, index) => [start, index + 1])),
    })
    const before = points.map(({ start, value }) => ({ start, value: value * 10 }))
    const { container, rerender } = render(
      <IntlProvider formats={I18N.FORMATS} locale={I18N.SUPPORTED_LOCALE.EN_US} messages={{}} timeZone={I18N.DEFAULT_TIMEZONE}>
        <TimeSeriesChart
          bucket={TIME_SERIES.BUCKET.DAY}
          label="New users"
          points={points}
          previous={{ label: "Previous 7 days", points: before }}
        />
      </IntlProvider>,
    )

    const surface = present(container.querySelector(".recharts-wrapper"))

    fireEvent.mouseMove(surface, { clientX: CHART.width - 1, clientY: CHART.height / 2 })

    await waitFor(() => {
      expect(screen.getByText("70", { ignore: "td" })).toBeInTheDocument()
    })

    expect(screen.getByText("7", { ignore: "td" })).toBeInTheDocument()
    expect(container.querySelector(".recharts-line-curve")).toHaveAttribute("stroke-dasharray", "4 4")

    rerender(
      <IntlProvider formats={I18N.FORMATS} locale={I18N.SUPPORTED_LOCALE.EN_US} messages={{}} timeZone={I18N.DEFAULT_TIMEZONE}>
        <TimeSeriesChart
          bucket={TIME_SERIES.BUCKET.DAY}
          label="New users"
          points={points}
          previous={{ label: "Previous 7 days", points: before.slice(0, -1) }}
        />
      </IntlProvider>,
    )

    const rows = within(screen.getByRole("table", { name: "New users" })).getAllByRole("row")

    expect(rows.at(0)).toHaveTextContent("New usersPrevious 7 days")
    expect(rows.at(-1)).toHaveTextContent("Nov 20, 202670")
  })
})
