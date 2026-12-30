import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"

import { describeSlowRequest, timeD1Call, timeRequest, timeWait } from "~/src/lib/testing/request-timing"

const NOW = new Date("2026-12-19T00:00:00.000Z")
const SIGN_IN = "POST /api/auth/sign-in/email"
const ADMIN = "GET /admin"
const POLAR = "https://api.polar.sh"
const RATE_LIMIT_SQL = 'select "count" from "rate_limit" where "key" = ?'
const USER_SQL = 'select "id" from "user" where "email" = ?'
const D1_SLOW_MS = TESTING.SLOW_REQUEST_MS + 400
const D1_FAST_MS = 30
const SQL_FAST_MS = 4
const SQL_SLOW_MS = 9
const NO_SQL_MS = 0
const POLAR_MS = 120
const CODE_MS = 50
const LONG_SQL_REPEATS = 40
const ROWS = [{ id: "lesson" }]
const SLOWEST_DETAIL = /; slowest [^ ]+ \d+ ms(?: \(SQL \d+ ms\))?: (?<detail>.*); alone$/u

type Report = (line: string) => void

const advance = (milliseconds: number): void => {
  vi.setSystemTime(Date.now() + milliseconds)
}

const waitFor = async <Result>({ milliseconds, result }: { readonly milliseconds: number; readonly result: Result }): Promise<Result> => {
  await Promise.resolve()
  advance(milliseconds)

  return result
}

const readRows = () => waitFor({ milliseconds: D1_FAST_MS, result: ROWS })

const searchRows = () => waitFor({ milliseconds: D1_SLOW_MS, result: ROWS })

const respond = (status: number = HTTP.STATUS.OK): Response => new Response(null, { status })

const slowestDetail = (report: ReturnType<typeof vi.fn<Report>>): string => {
  const [line = ""] = report.mock.lastCall ?? []

  return SLOWEST_DETAIL.exec(line)?.groups?.["detail"] ?? ""
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
})

describe(describeSlowRequest, () => {
  it("names each kind of wait by its time, the time outside them, the slowest wait and the requests alongside", () => {
    const ms = D1_SLOW_MS + D1_FAST_MS + POLAR_MS + CODE_MS

    const line = describeSlowRequest({
      alongside: [SIGN_IN, ADMIN, ADMIN],
      label: SIGN_IN,
      ms,
      status: HTTP.STATUS.OK,
      waits: [
        { detail: USER_SQL, label: TESTING.D1_WAIT, ms: D1_FAST_MS, sqlMs: [] },
        { detail: "POST /v1/customers", label: POLAR, ms: POLAR_MS, sqlMs: [] },
        { detail: RATE_LIMIT_SQL, label: TESTING.D1_WAIT, ms: D1_SLOW_MS, sqlMs: [] },
      ],
    })

    expect(line).toBe(
      `[slow request] ${SIGN_IN} ${HTTP.STATUS.OK} ${ms} ms: ` +
        `${TESTING.D1_WAIT} ${D1_SLOW_MS + D1_FAST_MS} ms in 2, ${POLAR} ${POLAR_MS} ms in 1, outside them ${CODE_MS} ms; ` +
        `slowest ${TESTING.D1_WAIT} ${D1_SLOW_MS} ms: ${RATE_LIMIT_SQL}; alongside 3: ${SIGN_IN}, ${ADMIN} ×2`,
    )
  })

  it("says a request that waited for nothing and ran alone spent its time outside any wait", () => {
    expect(describeSlowRequest({ alongside: [], label: ADMIN, ms: D1_SLOW_MS, status: HTTP.STATUS.NOT_FOUND, waits: [] })).toBe(
      `[slow request] ${ADMIN} ${HTTP.STATUS.NOT_FOUND} ${D1_SLOW_MS} ms: outside them ${D1_SLOW_MS} ms; alone`,
    )
  })

  it("counts no time outside the waits when overlapping waits add up to more than the request", () => {
    const line = describeSlowRequest({
      alongside: [],
      label: ADMIN,
      ms: D1_SLOW_MS,
      status: HTTP.STATUS.OK,
      waits: [
        { detail: USER_SQL, label: TESTING.D1_WAIT, ms: D1_SLOW_MS, sqlMs: [] },
        { detail: RATE_LIMIT_SQL, label: TESTING.D1_WAIT, ms: D1_SLOW_MS, sqlMs: [] },
      ],
    })

    expect(line).toContain("outside them 0 ms")
  })

  it("adds the time D1 reports for running the SQL of the calls that report one, so a slow call that ran its SQL fast shows it waited", () => {
    const ms = D1_SLOW_MS + D1_FAST_MS * 2

    const line = describeSlowRequest({
      alongside: [],
      label: SIGN_IN,
      ms,
      status: HTTP.STATUS.OK,
      waits: [
        { detail: USER_SQL, label: TESTING.D1_WAIT, ms: D1_FAST_MS, sqlMs: [] },
        { detail: RATE_LIMIT_SQL, label: TESTING.D1_WAIT, ms: D1_SLOW_MS, sqlMs: [NO_SQL_MS] },
        { detail: `${USER_SQL} (batch of 2)`, label: TESTING.D1_WAIT, ms: D1_FAST_MS, sqlMs: [SQL_FAST_MS, SQL_SLOW_MS] },
      ],
    })

    expect(line).toBe(
      `[slow request] ${SIGN_IN} ${HTTP.STATUS.OK} ${ms} ms: ` +
        `${TESTING.D1_WAIT} ${ms} ms in 3 (SQL ${SQL_FAST_MS + SQL_SLOW_MS} ms in 2), outside them 0 ms; ` +
        `slowest ${TESTING.D1_WAIT} ${D1_SLOW_MS} ms (SQL ${NO_SQL_MS} ms): ${RATE_LIMIT_SQL}; alone`,
    )
  })
})

describe(timeRequest, () => {
  it("reports a request slower than SLOW_REQUEST_MS with the waits it made and the requests that ran alongside it", async () => {
    const report = vi.fn<Report>()
    const { promise: held, resolve: release } = Promise.withResolvers<null>()

    const slow = timeRequest({
      handle: async () => {
        await timeWait({ detail: RATE_LIMIT_SQL, label: TESTING.D1_WAIT, wait: () => held })
        await timeWait({ detail: "GET /v1/products", label: POLAR, wait: () => waitFor({ milliseconds: POLAR_MS, result: null }) })

        return respond()
      },

      label: SIGN_IN,
      report,
    })
    const fast = await timeRequest({ handle: () => waitFor({ milliseconds: D1_FAST_MS, result: respond() }), label: ADMIN, report })
    advance(D1_SLOW_MS)
    release(null)
    const slowResponse = await slow

    expect([fast.status, slowResponse.status]).toStrictEqual([HTTP.STATUS.OK, HTTP.STATUS.OK])
    expect(report.mock.calls).toStrictEqual([
      [
        `[slow request] ${SIGN_IN} ${HTTP.STATUS.OK} ${D1_FAST_MS + D1_SLOW_MS + POLAR_MS} ms: ` +
          `${TESTING.D1_WAIT} ${D1_FAST_MS + D1_SLOW_MS} ms in 1, ${POLAR} ${POLAR_MS} ms in 1, outside them 0 ms; ` +
          `slowest ${TESTING.D1_WAIT} ${D1_FAST_MS + D1_SLOW_MS} ms: ${RATE_LIMIT_SQL}; alongside 1: ${ADMIN}`,
      ],
    ])
  })

  it("leaves a finished request out of the ones that run after it", async () => {
    const report = vi.fn<Report>()
    await timeRequest({ handle: () => Promise.resolve(respond()), label: ADMIN, report })

    await timeRequest({ handle: () => waitFor({ milliseconds: D1_SLOW_MS, result: respond() }), label: SIGN_IN, report })

    expect(report).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/; alone$/u))
  })

  it("keeps the time of a wait that fails and passes its error on", async () => {
    const report = vi.fn<Report>()
    const failure = new Error("D1_ERROR: database is locked")

    const response = await timeRequest({
      handle: async () => {
        const wait = timeWait({
          detail: USER_SQL,
          label: TESTING.D1_WAIT,

          wait: async () => {
            await waitFor({ milliseconds: D1_SLOW_MS, result: null })
            throw failure
          },
        })

        await expect(wait).rejects.toBe(failure)

        return respond(HTTP.STATUS.INTERNAL_SERVER_ERROR)
      },

      label: SIGN_IN,
      report,
    })

    expect(response.status).toBe(HTTP.STATUS.INTERNAL_SERVER_ERROR)
    expect(slowestDetail(report)).toBe(USER_SQL)
  })
})

describe(timeWait, () => {
  it("runs a wait made outside any request and keeps no record of it", async () => {
    const report = vi.fn<Report>()

    const result = await timeWait({
      detail: USER_SQL,
      label: TESTING.D1_WAIT,
      wait: () => waitFor({ milliseconds: D1_SLOW_MS, result: USER_SQL }),
    })
    await timeRequest({ handle: () => waitFor({ milliseconds: D1_SLOW_MS, result: respond() }), label: ADMIN, report })

    expect(result).toBe(USER_SQL)
    expect(report).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(`: outside them ${D1_SLOW_MS} ms; alone`))
  })

  it("writes a long detail on one line and shortens it to WAIT_DETAIL_CHARACTERS", async () => {
    const report = vi.fn<Report>()
    const longSql = `${USER_SQL}\n    and "banned" = 0`.repeat(LONG_SQL_REPEATS)

    await timeRequest({
      handle: () =>
        timeWait({ detail: longSql, label: TESTING.D1_WAIT, wait: () => waitFor({ milliseconds: D1_SLOW_MS, result: respond() }) }),

      label: SIGN_IN,
      report,
    })

    expect(slowestDetail(report)).toBe(longSql.replaceAll(/\s+/gu, " ").slice(0, TESTING.WAIT_DETAIL_CHARACTERS))
  })
})

describe(timeD1Call, () => {
  it("times a call as a D1 wait named by its SQL, with the SQL time D1 reports, and keeps what the call returns", async () => {
    const report = vi.fn<Report>()
    const results: (typeof ROWS)[] = []

    await timeRequest({
      handle: async () => {
        results.push(
          await timeD1Call({ call: readRows, sql: [RATE_LIMIT_SQL], sqlMs: () => [SQL_FAST_MS] }),
          await timeD1Call({ call: searchRows, sql: [USER_SQL], sqlMs: () => [SQL_SLOW_MS] }),
          await timeD1Call({ call: readRows, sql: [USER_SQL] }),
        )

        return respond()
      },

      label: SIGN_IN,
      report,
    })

    const waitsMs = D1_FAST_MS + D1_SLOW_MS + D1_FAST_MS

    expect(results).toStrictEqual([ROWS, ROWS, ROWS])
    expect(report).toHaveBeenCalledExactlyOnceWith(
      `[slow request] ${SIGN_IN} ${HTTP.STATUS.OK} ${waitsMs} ms: ` +
        `${TESTING.D1_WAIT} ${waitsMs} ms in 3 (SQL ${SQL_FAST_MS + SQL_SLOW_MS} ms in 2), outside them 0 ms; ` +
        `slowest ${TESTING.D1_WAIT} ${D1_SLOW_MS} ms (SQL ${SQL_SLOW_MS} ms): ${USER_SQL}; alone`,
    )
  })

  it("names a batch by its first statement and its size, and an empty batch by its size", async () => {
    const details = await Array.fromAsync([[RATE_LIMIT_SQL, USER_SQL], []], async (sql) => {
      const report = vi.fn<Report>()

      await timeRequest({
        handle: async () => {
          await timeD1Call({ call: searchRows, sql })

          return respond()
        },

        label: SIGN_IN,
        report,
      })

      return slowestDetail(report)
    })

    expect(details).toStrictEqual([`${RATE_LIMIT_SQL} (batch of 2)`, "(batch of 0)"])
  })
})
