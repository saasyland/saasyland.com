import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  D1_WAIT,
  SLOW_REQUEST_MS,
  WAIT_DETAIL_CHARACTERS,
  describeSlowRequest,
  timeD1,
  timeRequest,
  timeWait,
} from "~/src/platform/testing/request-timing"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

const NOW = new Date("2026-12-19T00:00:00.000Z")
const SIGN_IN = "POST /api/auth/sign-in/email"
const ADMIN = "GET /admin"
const POLAR = "https://api.polar.sh"
const RATE_LIMIT_SQL = 'select "count" from "rate_limit" where "key" = ?'
const USER_SQL = 'select "id" from "user" where "email" = ?'
const D1_SLOW_MS = SLOW_REQUEST_MS + 400
const D1_FAST_MS = 30
const POLAR_MS = 120
const CODE_MS = 50
const LONG_SQL_REPEATS = 40
const FAST_D1_CALLS = 6
const SLOWEST_DETAIL = /; slowest [^ ]+ \d+ ms: (?<detail>.*); alone$/u

type Report = (line: string) => void

const advance = (milliseconds: number): void => {
  vi.setSystemTime(Date.now() + milliseconds)
}

const waitFor = async <Result>({ milliseconds, result }: { readonly milliseconds: number; readonly result: Result }): Promise<Result> => {
  await Promise.resolve()
  advance(milliseconds)

  return result
}

const respond = (status: number = HTTP_STATUS.OK): Response => new Response(null, { status })

const slowestDetail = (report: ReturnType<typeof vi.fn<Report>>): string =>
  SLOWEST_DETAIL.exec(report.mock.lastCall?.[0] ?? "")?.groups?.["detail"] ?? ""

const createDatabase = () => {
  class FakeD1 {
    readonly statement: string

    constructor(statement: string) {
      this.statement = statement
    }

    all(): Promise<{ readonly results: readonly string[] }> {
      return waitFor({ milliseconds: D1_FAST_MS, result: { results: [this.statement] } })
    }

    batch(statements: readonly FakeD1[]): Promise<number> {
      return waitFor({ milliseconds: D1_FAST_MS, result: statements.length })
    }

    exec(query: string): Promise<{ readonly count: number }> {
      return waitFor({ milliseconds: D1_FAST_MS, result: { count: query.length } })
    }

    first(): Promise<string> {
      return waitFor({ milliseconds: D1_FAST_MS, result: this.statement })
    }

    prepare(query: string): FakeD1 {
      return new FakeD1(query)
    }

    raw(): Promise<readonly (readonly string[])[]> {
      return waitFor({ milliseconds: D1_FAST_MS, result: [[this.statement]] })
    }

    run(): Promise<{ readonly success: boolean }> {
      return waitFor({ milliseconds: D1_SLOW_MS, result: { success: true } })
    }
  }

  return new FakeD1("")
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
})

afterEach(() => {
  vi.useRealTimers()
})

describe("describeSlowRequest", () => {
  it("names each kind of wait by its time, the time outside them, the slowest wait and the requests alongside", () => {
    const ms = D1_SLOW_MS + D1_FAST_MS + POLAR_MS + CODE_MS

    const line = describeSlowRequest({
      alongside: [SIGN_IN, ADMIN, ADMIN],
      label: SIGN_IN,
      ms,
      status: HTTP_STATUS.OK,
      waits: [
        { detail: USER_SQL, label: D1_WAIT, ms: D1_FAST_MS },
        { detail: "POST /v1/customers", label: POLAR, ms: POLAR_MS },
        { detail: RATE_LIMIT_SQL, label: D1_WAIT, ms: D1_SLOW_MS },
      ],
    })

    expect(line).toBe(
      `[slow request] ${SIGN_IN} ${String(HTTP_STATUS.OK)} ${String(ms)} ms: ` +
        `${D1_WAIT} ${String(D1_SLOW_MS + D1_FAST_MS)} ms in 2, ${POLAR} ${String(POLAR_MS)} ms in 1, outside them ${String(CODE_MS)} ms; ` +
        `slowest ${D1_WAIT} ${String(D1_SLOW_MS)} ms: ${RATE_LIMIT_SQL}; alongside 3: ${SIGN_IN}, ${ADMIN} ×2`,
    )
  })

  it("says a request that waited for nothing and ran alone spent its time outside any wait", () => {
    expect(describeSlowRequest({ alongside: [], label: ADMIN, ms: D1_SLOW_MS, status: HTTP_STATUS.NOT_FOUND, waits: [] })).toBe(
      `[slow request] ${ADMIN} ${String(HTTP_STATUS.NOT_FOUND)} ${String(D1_SLOW_MS)} ms: outside them ${String(D1_SLOW_MS)} ms; alone`,
    )
  })

  it("counts no time outside the waits when overlapping waits add up to more than the request", () => {
    const line = describeSlowRequest({
      alongside: [],
      label: ADMIN,
      ms: D1_SLOW_MS,
      status: HTTP_STATUS.OK,
      waits: [
        { detail: USER_SQL, label: D1_WAIT, ms: D1_SLOW_MS },
        { detail: RATE_LIMIT_SQL, label: D1_WAIT, ms: D1_SLOW_MS },
      ],
    })

    expect(line).toContain("outside them 0 ms")
  })
})

describe("timeRequest", () => {
  it("reports a request slower than SLOW_REQUEST_MS with the waits it made and the requests that ran alongside it", async () => {
    const report = vi.fn<Report>()
    const { promise: held, resolve: release } = Promise.withResolvers<null>()

    const slow = timeRequest({
      handle: async () => {
        await timeWait({ detail: RATE_LIMIT_SQL, label: D1_WAIT, wait: () => held })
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

    expect([fast.status, slowResponse.status]).toStrictEqual([HTTP_STATUS.OK, HTTP_STATUS.OK])
    expect(report.mock.calls).toStrictEqual([
      [
        `[slow request] ${SIGN_IN} ${String(HTTP_STATUS.OK)} ${String(D1_FAST_MS + D1_SLOW_MS + POLAR_MS)} ms: ` +
          `${D1_WAIT} ${String(D1_FAST_MS + D1_SLOW_MS)} ms in 1, ${POLAR} ${String(POLAR_MS)} ms in 1, outside them 0 ms; ` +
          `slowest ${D1_WAIT} ${String(D1_FAST_MS + D1_SLOW_MS)} ms: ${RATE_LIMIT_SQL}; alongside 1: ${ADMIN}`,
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
    const errors: unknown[] = []

    const response = await timeRequest({
      handle: async () => {
        try {
          await timeWait({
            detail: USER_SQL,
            label: D1_WAIT,

            wait: async () => {
              await waitFor({ milliseconds: D1_SLOW_MS, result: null })
              throw failure
            },
          })
        } catch (error) {
          errors.push(error)
        }

        return respond(HTTP_STATUS.INTERNAL_SERVER_ERROR)
      },

      label: SIGN_IN,
      report,
    })

    expect([response.status, errors]).toStrictEqual([HTTP_STATUS.INTERNAL_SERVER_ERROR, [failure]])
    expect(slowestDetail(report)).toBe(USER_SQL)
  })
})

describe("timeWait", () => {
  it("runs a wait made outside any request and keeps no record of it", async () => {
    const report = vi.fn<Report>()

    const result = await timeWait({ detail: USER_SQL, label: D1_WAIT, wait: () => waitFor({ milliseconds: D1_SLOW_MS, result: USER_SQL }) })
    await timeRequest({ handle: () => waitFor({ milliseconds: D1_SLOW_MS, result: respond() }), label: ADMIN, report })

    expect(result).toBe(USER_SQL)
    expect(report).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(`: outside them ${String(D1_SLOW_MS)} ms; alone`))
  })

  it("writes a long detail on one line and shortens it to WAIT_DETAIL_CHARACTERS", async () => {
    const report = vi.fn<Report>()
    const longSql = `${USER_SQL}\n    and "banned" = 0`.repeat(LONG_SQL_REPEATS)

    await timeRequest({
      handle: () => timeWait({ detail: longSql, label: D1_WAIT, wait: () => waitFor({ milliseconds: D1_SLOW_MS, result: respond() }) }),
      label: SIGN_IN,
      report,
    })

    expect(slowestDetail(report)).toBe(longSql.replaceAll(/\s+/gu, " ").slice(0, WAIT_DETAIL_CHARACTERS))
  })
})

describe("timeD1", () => {
  it("times every call of the binding as a D1 wait named by its SQL and keeps what each call returns", async () => {
    const database = createDatabase()
    timeD1(database)
    const report = vi.fn<Report>()
    const results: unknown[] = []

    await timeRequest({
      handle: async () => {
        const statement = database.prepare(USER_SQL)
        const all = await statement.all()
        const first = await statement.first()
        const raw = await statement.raw()
        const run = await statement.run()
        const batch = await database.batch([database.prepare(RATE_LIMIT_SQL), statement])
        const empty = await database.batch([])
        const exec = await database.exec(RATE_LIMIT_SQL)
        results.push(all, first, raw, run, batch, empty, exec)

        return respond()
      },

      label: SIGN_IN,
      report,
    })

    const waitsMs = D1_FAST_MS * FAST_D1_CALLS + D1_SLOW_MS
    expect(results).toStrictEqual([
      { results: [USER_SQL] },
      USER_SQL,
      [[USER_SQL]],
      { success: true },
      2,
      0,
      { count: RATE_LIMIT_SQL.length },
    ])
    expect(report).toHaveBeenCalledExactlyOnceWith(
      `[slow request] ${SIGN_IN} ${String(HTTP_STATUS.OK)} ${String(waitsMs)} ms: ` +
        `${D1_WAIT} ${String(waitsMs)} ms in ${String(FAST_D1_CALLS + 1)}, outside them 0 ms; ` +
        `slowest ${D1_WAIT} ${String(D1_SLOW_MS)} ms: ${USER_SQL}; alone`,
    )
  })

  it("names a batch by its first statement and its size, and an empty batch by its size", async () => {
    const database = createDatabase()
    timeD1(database)
    const details: string[] = []

    for (const statements of [[database.prepare(RATE_LIMIT_SQL), database.prepare(USER_SQL)], []]) {
      const report = vi.fn<Report>()

      await timeRequest({
        handle: async () => {
          await database.batch(statements)
          advance(D1_SLOW_MS)

          return respond()
        },

        label: SIGN_IN,
        report,
      })
      details.push(slowestDetail(report))
    }

    expect(details).toStrictEqual([`${RATE_LIMIT_SQL} (batch of 2)`, "(batch of 0)"])
  })
})
