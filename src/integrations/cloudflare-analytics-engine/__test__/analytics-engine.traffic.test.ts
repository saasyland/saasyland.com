import { env } from "cloudflare:workers"

import { DatabaseSync } from "node:sqlite"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { ANALYTICS_ENGINE } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import { writeAnalyticsEvent } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.page-views"
import { trafficQuery } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"
import type { AnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { TIME } from "~/src/modules/_core/constants/time"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { present } from "~/src/lib/testing/lib/present"
import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"
import { failAnalyticsEngine } from "~/src/lib/testing/mocks/analytics-engine"
import { takeAnalyticsDataPoints } from "~/src/lib/testing/mocks/cloudflare"

import { TEST_TRAFFIC } from "~/e2e/data/analytics"
import { ROUTES } from "~/src/routes"

const NOW = new Date("2026-11-20T15:00:00.000Z")
const HOST = "127.0.0.1:3000"
const PREVIEW_HOST = "preview.saasyland.com"
const BUCKET = "2026-11-20"
const FORMAT_JSON = " FORMAT JSON"
const WEEK_START = new Date("2026-11-14T00:00:00.000Z")
const TOKEN = String(env.CLOUDFLARE_ANALYTICS_TOKEN)

const visitOf = (host: string): AnalyticsEngine["fields"] => ({
  country: "",
  entrance: ANALYTICS_ENGINE.ENTRANCE.FIRST_PAGE,
  host,
  locale: I18N.DEFAULT_LOCALE,
  path: ROUTES.HOME,
  referrer: "",
  tier: "",
  utmCampaign: "",
  utmMedium: "",
  utmSource: "",
})

const earlierPoint = ({
  event,
  fields,
}: {
  readonly event: AnalyticsEngine["event"]
  readonly fields: AnalyticsEngine["fields"]
}): AnalyticsEngineDataPoint => {
  const columns: Readonly<Record<AnalyticsEngine["column"], string>> = { ...fields, event: "" }

  return { blobs: ANALYTICS_ENGINE.COLUMNS.map((column) => columns[column]), indexes: [event] }
}

const runOnPoints = ({ points, query }: { readonly points: readonly AnalyticsEngineDataPoint[]; readonly query: string }) => {
  const database = new DatabaseSync(":memory:")
  database.function("formatDateTime", { varargs: true }, () => BUCKET)
  database.function("toStartOfDay", (timestamp) => timestamp)
  database.function("toDateTime", (seconds) => seconds)
  const blobs = ANALYTICS_ENGINE.COLUMNS.map((_, index) => `blob${index + 1}`)
  database.exec(`CREATE TABLE ${ANALYTICS_ENGINE.DATASET} (timestamp INTEGER, index1 TEXT, ${blobs.join(", ")}, _sample_interval INTEGER)`)
  const insert = database.prepare(`INSERT INTO ${ANALYTICS_ENGINE.DATASET} VALUES (?, ?, ${blobs.map(() => "?").join(", ")}, 1)`)
  for (const { blobs: values = [], indexes = [] } of points) {
    insert.run(
      NOW.getTime() / TIME.MILLISECONDS_PER_SECOND,
      testingZodSchemas.text.parse(indexes[0]),
      ...blobs.map((_, index) => testingZodSchemas.text.default("").parse(values[index])),
    )
  }

  return testingZodSchemas.records.parse(database.prepare(query).all())
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
  signInAs({ role: AUTH.ROLE.ADMIN })
})

afterEach(() => {
  env.CLOUDFLARE_ANALYTICS_TOKEN = TOKEN
})

describe("getTraffic", () => {
  it("reads the page views, visits, funnel events, top pages, sources and countries of this host from Analytics Engine", async () => {
    const traffic = await executeQuery(trafficQuery())

    expect(traffic).toMatchObject({
      bucket: TIME_SERIES.BUCKET.DAY,
      countries: TEST_TRAFFIC.countries.map((row) => ({ ...row, id: row.country })),
      outcome: READ_OUTCOME.READY,
      pages: TEST_TRAFFIC.pages.map((row) => ({ ...row, id: row.page })),
      sources: TEST_TRAFFIC.sources.map((row) => ({ ...row, id: `${row.source} ${row.campaign}` })),
      totals: TEST_TRAFFIC.totals,
    })
    expect(traffic).toHaveProperty("points.length", 30)
    expect(traffic).toHaveProperty(["points", 29, "value"], TEST_TRAFFIC.totals.views)
    expect(traffic).toHaveProperty(["points", 0, "value"], 0)
  })

  it("filters every query on this host and the first day of the period", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")

    await executeQuery(trafficQuery({ range: TIME_SERIES.RANGE.LAST_7_DAYS }))

    const bodies = await Promise.all(fetchSpy.mock.calls.map(([input, init]) => new Request(input, init).text()))

    expect(bodies).toHaveLength(4)

    for (const body of bodies) {
      expect(body).toContain(
        `FROM saasyland_page_views WHERE timestamp >= toDateTime(${WEEK_START.getTime() / TIME.MILLISECONDS_PER_SECOND}) AND blob1 = '${HOST}'`,
      )
    }
  })

  it("counts the events indexed by their host and those written earlier with their kind as the index, and leaves out another host's", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
    writeAnalyticsEvent({ event: ANALYTICS_ENGINE.EVENT.PAGE_VIEW, fields: visitOf(HOST) })
    writeAnalyticsEvent({ event: ANALYTICS_ENGINE.EVENT.CHECKOUT_STARTED, fields: visitOf(HOST) })
    writeAnalyticsEvent({ event: ANALYTICS_ENGINE.EVENT.PAGE_VIEW, fields: visitOf(PREVIEW_HOST) })
    const points = [
      ...takeAnalyticsDataPoints(),
      earlierPoint({ event: ANALYTICS_ENGINE.EVENT.PAGE_VIEW, fields: visitOf(HOST) }),
      earlierPoint({ event: ANALYTICS_ENGINE.EVENT.CHECKOUT_STARTED, fields: visitOf(HOST) }),
      earlierPoint({ event: ANALYTICS_ENGINE.EVENT.PAGE_VIEW, fields: visitOf(PREVIEW_HOST) }),
    ]

    await executeQuery(trafficQuery({ range: TIME_SERIES.RANGE.LAST_7_DAYS }))

    const bodies = await Promise.all(fetchSpy.mock.calls.map(([input, init]) => new Request(input, init).text()))
    const buckets = present(bodies.find((body) => body.includes("GROUP BY bucket")))

    expect(runOnPoints({ points, query: buckets.slice(0, -FORMAT_JSON.length) })).toStrictEqual([
      { bucket: BUCKET, checkouts: 2, signUps: 0, views: 2, visits: 2 },
    ])
  })

  it("groups a 12-month period by month", async () => {
    const traffic = await executeQuery(trafficQuery({ range: TIME_SERIES.RANGE.LAST_12_MONTHS }))

    expect(traffic).toMatchObject({ bucket: TIME_SERIES.BUCKET.MONTH, totals: TEST_TRAFFIC.totals })
    expect(traffic).toHaveProperty(["points", 11, "value"], TEST_TRAFFIC.totals.views)
  })

  it("says the counts are not configured when the deployment has no Analytics Engine token", async () => {
    env.CLOUDFLARE_ANALYTICS_TOKEN = ""

    await expect(executeQuery(trafficQuery())).resolves.toStrictEqual({ outcome: READ_OUTCOME.UNCONFIGURED })
  })

  it("says the counts are unavailable and logs the cause when Analytics Engine fails", async () => {
    const log = vi.spyOn(console, "error").mockReturnValue()
    failAnalyticsEngine()
    const fetch = vi.spyOn(globalThis, "fetch")

    await expect(executeQuery(trafficQuery())).resolves.toStrictEqual({ outcome: READ_OUTCOME.UNAVAILABLE })
    expect(fetch.mock.lastCall?.[1]?.signal).toBeInstanceOf(AbortSignal)
    expect(log).toHaveBeenCalledWith({ event: LOG_EVENT.ANALYTICS.QUERY }, new Error("The Analytics Engine SQL API answered 503"))
  })

  it.each([AUTH.ROLE.CUSTOMER, AUTH.ROLE.EDITOR])("refuses a %s", async (role) => {
    signInAs({ role })

    await expect(executeQuery(trafficQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })
})
