import { env } from "cloudflare:workers"

import { beforeAll, beforeEach, describe, expect, it } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"

import { wrapD1 } from "~/src/lib/testing/d1-calls"
import { failTable, failingTableMessage, withFailingTable } from "~/src/lib/testing/failing-tables"

import { APP_URL } from "~/src/presentation/branding"

const FAILING_TABLE = "lesson"
const LESSON_SQL = `select "id" from "${FAILING_TABLE}" where "created_at" >= ?`
const SIMILAR_TABLE_SQL = `select "id" from "${FAILING_TABLE}_attachment"`
const COUNT_SQL = 'select count(*) as "users" from "user"'

const executed: string[] = []

const record = <Result>({ call, sql }: { readonly call: () => Promise<Result>; readonly sql: readonly string[] }): Promise<Result> => {
  executed.push(...sql)

  return call()
}

const ANSWER = "answer"

const RESPONSE_HEADER = { name: "x-answer", value: "kept" } as const

const requestFailing = (table: string): Request => new Request(APP_URL, { headers: { [TESTING.FAILING_TABLE_HEADER]: table } })

const answer = (): Response =>
  new Response(ANSWER, { headers: { [RESPONSE_HEADER.name]: RESPONSE_HEADER.value }, status: HTTP.STATUS.CREATED })

beforeAll(() => {
  wrapD1({ database: env.DB, wrap: record })
  wrapD1({ database: env.DB, wrap: failTable })
})

beforeEach(() => {
  executed.length = 0
})

describe(failTable, () => {
  it("fails every D1 call on the table that the request's header names and marks the answer with that table", async () => {
    const statement = env.DB.prepare(LESSON_SQL)
    const calls = [
      () => statement.all(),
      () => statement.first(),
      () => statement.raw(),
      () => statement.run(),
      () => statement.bind(0).all(),
      () => env.DB.batch([env.DB.prepare(COUNT_SQL), statement]),
      () => env.DB.exec(LESSON_SQL),
    ]
    const settled: PromiseSettledResult<object | null>[] = []

    const response = await withFailingTable({
      handle: async () => {
        settled.push(...(await Promise.allSettled(calls.map((call) => call()))))

        return answer()
      },

      request: requestFailing(FAILING_TABLE),
    })

    expect(settled).toStrictEqual(calls.map(() => ({ reason: new Error(failingTableMessage(FAILING_TABLE)), status: "rejected" })))
    expect(executed).toStrictEqual([])
    expect(response.status).toBe(HTTP.STATUS.CREATED)
    expect(response.headers.get(RESPONSE_HEADER.name)).toBe(RESPONSE_HEADER.value)
    expect(response.headers.get(TESTING.FAILED_TABLE_HEADER)).toBe(FAILING_TABLE)
    await expect(response.text()).resolves.toBe(ANSWER)
  })

  it("runs the calls on other tables, including one whose name starts with the failing table's, and leaves the answer unmarked", async () => {
    const unmarked = answer()
    const results: (object | null)[] = []

    const response = await withFailingTable({
      handle: async () => {
        results.push(await env.DB.prepare(COUNT_SQL).first(), await env.DB.prepare(SIMILAR_TABLE_SQL).raw())

        return unmarked
      },

      request: requestFailing(FAILING_TABLE),
    })

    expect(results).toMatchObject([{ users: 0 }, []])
    expect(executed).toStrictEqual([COUNT_SQL, SIMILAR_TABLE_SQL])
    expect(response).toBe(unmarked)
    expect(response.headers.has(TESTING.FAILED_TABLE_HEADER)).toBe(false)
  })

  it("runs every call in a request without the header, in one whose header is empty and outside any request", async () => {
    const read = async (): Promise<Response> => {
      await env.DB.prepare(LESSON_SQL).bind(0).first()

      return answer()
    }

    const responses = [
      await withFailingTable({ handle: read, request: new Request(APP_URL) }),
      await withFailingTable({ handle: read, request: requestFailing("") }),
      await read(),
    ]

    expect(executed).toStrictEqual([LESSON_SQL, LESSON_SQL, LESSON_SQL])
    expect(responses.map(({ headers }) => headers.has(TESTING.FAILED_TABLE_HEADER))).toStrictEqual([false, false, false])
  })
})
