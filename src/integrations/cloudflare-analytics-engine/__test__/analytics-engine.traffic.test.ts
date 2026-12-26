import { env } from "cloudflare:workers"

import { DatabaseSync } from "node:sqlite"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import {
  ANALYTICS_COLUMNS,
  ANALYTICS_DATASET,
  ANALYTICS_ENTRANCE,
  ANALYTICS_EVENT,
  ANALYTICS_FIELDS,
  type AnalyticsEvent,
  type AnalyticsFields,
} from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import { writeAnalyticsEvent } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.page-views"
import { trafficQuery } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { TIME_BUCKET, TIME_RANGE } from "~/src/modules/_core/constants/time-series"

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
const textSchema = zod.string()
const rowsSchema = zod.array(zod.record(zod.string(), zod.unknown()))
const WEEK_START = new Date("2026-11-14T00:00:00.000Z")
const TOKEN = String(env.CLOUDFLARE_ANALYTICS_TOKEN)

const visitOf = (host: string): AnalyticsFields => ({
  country: "",
  entrance: ANALYTICS_ENTRANCE.FIRST_PAGE,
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
  readonly event: AnalyticsEvent
  readonly fields: AnalyticsFields
}): AnalyticsEngineDataPoint => ({
  blobs: ANALYTICS_FIELDS.map((field) => fields[field]),
  indexes: [event],
})

const runOnPoints = ({ points, query }: { readonly points: readonly AnalyticsEngineDataPoint[]; readonly query: string }) => {
  const database = new DatabaseSync(":memory:")
  database.function("formatDateTime", { varargs: true }, () => BUCKET)
  database.function("toDateTime", (seconds) => seconds)
  const blobs = ANALYTICS_COLUMNS.map((_, index) => `blob${index + 1}`)
  database.exec(`CREATE TABLE ${ANALYTICS_DATASET} (timestamp INTEGER, index1 TEXT, ${blobs.join(", ")}, _sample_interval INTEGER)`)
  const insert = database.prepare(`INSERT INTO ${ANALYTICS_DATASET} VALUES (?, ?, ${blobs.map(() => "?").join(", ")}, 1)`)
  for (const { blobs: values = [], indexes = [] } of points) {
    insert.run(
      NOW.getTime() / MILLISECONDS_PER_SECOND,
      textSchema.parse(indexes[0]),
      ...blobs.map((_, index) => textSchema.default("").parse(values[index])),
    )
  }

  return rowsSchema.parse(database.prepare(query).all())
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
  signInAs({ role: ROLE_CODES.ADMIN })
})

afterEach(() => {
  env.CLOUDFLARE_ANALYTICS_TOKEN = TOKEN
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("getTraffic", () => {
  it("reads the page views, visits, funnel events, top pages, sources and countries of this host from Analytics Engine", async () => {
    const traffic = await executeQuery(trafficQuery())

    expect(traffic).toMatchObject({
      bucket: TIME_BUCKET.DAY,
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

    await executeQuery(trafficQuery({ range: TIME_RANGE.LAST_7_DAYS }))

    const bodies = await Promise.all(fetchSpy.mock.calls.map(([input, init]) => new Request(input, init).text()))

    expect(bodies).toHaveLength(4)

    for (const body of bodies) {
      expect(body).toContain(
        `FROM saasyland_page_views WHERE timestamp >= toDateTime(${WEEK_START.getTime() / MILLISECONDS_PER_SECOND}) AND blob1 = '${HOST}'`,
      )
    }
  })

  it("counts the events indexed by their host and those written earlier with their kind as the index, and leaves out another host's", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
    writeAnalyticsEvent({ event: ANALYTICS_EVENT.PAGE_VIEW, fields: visitOf(HOST) })
    writeAnalyticsEvent({ event: ANALYTICS_EVENT.CHECKOUT_STARTED, fields: visitOf(HOST) })
    writeAnalyticsEvent({ event: ANALYTICS_EVENT.PAGE_VIEW, fields: visitOf(PREVIEW_HOST) })
    const points = [
      ...takeAnalyticsDataPoints(),
      earlierPoint({ event: ANALYTICS_EVENT.PAGE_VIEW, fields: visitOf(HOST) }),
      earlierPoint({ event: ANALYTICS_EVENT.CHECKOUT_STARTED, fields: visitOf(HOST) }),
      earlierPoint({ event: ANALYTICS_EVENT.PAGE_VIEW, fields: visitOf(PREVIEW_HOST) }),
    ]

    await executeQuery(trafficQuery({ range: TIME_RANGE.LAST_7_DAYS }))

    const bodies = await Promise.all(fetchSpy.mock.calls.map(([input, init]) => new Request(input, init).text()))
    const buckets = present(bodies.find((body) => body.includes("GROUP BY bucket")))

    expect(runOnPoints({ points, query: buckets.slice(0, -FORMAT_JSON.length) })).toStrictEqual([
      { bucket: BUCKET, checkouts: 2, signUps: 0, views: 2, visits: 2 },
    ])
  })

  it("groups a 12-month period by month", async () => {
    const traffic = await executeQuery(trafficQuery({ range: TIME_RANGE.LAST_12_MONTHS }))

    expect(traffic).toMatchObject({ bucket: TIME_BUCKET.MONTH, totals: TEST_TRAFFIC.totals })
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

  it.each([ROLE_CODES.CUSTOMER, ROLE_CODES.EDITOR])("refuses a %s", async (role) => {
    signInAs({ role })

    await expect(executeQuery(trafficQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })
})
