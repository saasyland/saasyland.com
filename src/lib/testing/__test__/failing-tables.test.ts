import { describe, expect, it } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"

import { failTables, failingTableMessage, withFailingTable } from "~/src/lib/testing/failing-tables"

import { APP_URL } from "~/src/presentation/branding"

const FAILING_TABLE = "newsletter_subscriber"
const SUBSCRIBER_SQL = `select count(*) from "${FAILING_TABLE}" where "created_at" >= ?`
const SIMILAR_TABLE_SQL = `select "id" from "${FAILING_TABLE}_archive"`
const USER_SQL = 'select "id" from "user" where "email" = ?'

const createDatabase = () => {
  class FakeD1 {
    public readonly executed: string[]

    public readonly statement: string

    public constructor({ executed, statement }: { readonly executed: string[]; readonly statement: string }) {
      this.executed = executed
      this.statement = statement
    }

    public all(): Promise<{ readonly results: readonly string[] }> {
      return this.execute({ result: { results: [this.statement] }, sql: [this.statement] })
    }

    public batch(statements: readonly FakeD1[]): Promise<readonly string[]> {
      const sql = statements.map(({ statement }) => statement)

      return this.execute({ result: sql, sql })
    }

    public exec(query: string): Promise<{ readonly count: number }> {
      return this.execute({ result: { count: query.length }, sql: [query] })
    }

    public first(): Promise<string> {
      return this.execute({ result: this.statement, sql: [this.statement] })
    }

    public prepare(query: string): FakeD1 {
      return new FakeD1({ executed: this.executed, statement: query })
    }

    public raw(): Promise<readonly (readonly string[])[]> {
      return this.execute({ result: [[this.statement]], sql: [this.statement] })
    }

    public run(): Promise<{ readonly success: boolean }> {
      return this.execute({ result: { success: true }, sql: [this.statement] })
    }

    private execute<Result>({ result, sql }: { readonly result: Result; readonly sql: readonly string[] }): Promise<Result> {
      this.executed.push(...sql)

      return Promise.resolve(result)
    }
  }

  const database = new FakeD1({ executed: [], statement: "" })
  failTables(database)

  return database
}

const ANSWER = "answer"

const RESPONSE_HEADER = { name: "x-answer", value: "kept" } as const

const requestFailing = (table: string): Request => new Request(APP_URL, { headers: { [TESTING.FAILING_TABLE_HEADER]: table } })

const answer = (): Response =>
  new Response(ANSWER, { headers: { [RESPONSE_HEADER.name]: RESPONSE_HEADER.value }, status: HTTP.STATUS.CREATED })

describe(failTables, () => {
  it("fails every D1 call on the table that the request's header names and marks the answer with that table", async () => {
    const database = createDatabase()
    const statement = database.prepare(SUBSCRIBER_SQL)
    const calls = [
      (): Promise<unknown> => statement.all(),
      (): Promise<unknown> => statement.first(),
      (): Promise<unknown> => statement.raw(),
      (): Promise<unknown> => statement.run(),
      (): Promise<unknown> => database.batch([database.prepare(USER_SQL), statement]),
      (): Promise<unknown> => database.exec(SUBSCRIBER_SQL),
    ]
    const settled: PromiseSettledResult<unknown>[] = []

    const response = await withFailingTable({
      handle: async () => {
        settled.push(...(await Promise.allSettled(calls.map((call) => call()))))

        return answer()
      },

      request: requestFailing(FAILING_TABLE),
    })

    expect(settled).toStrictEqual(calls.map(() => ({ reason: new Error(failingTableMessage(FAILING_TABLE)), status: "rejected" })))
    expect(database.executed).toStrictEqual([])
    expect(response.status).toBe(HTTP.STATUS.CREATED)
    expect(response.headers.get(RESPONSE_HEADER.name)).toBe(RESPONSE_HEADER.value)
    expect(response.headers.get(TESTING.FAILED_TABLE_HEADER)).toBe(FAILING_TABLE)
    await expect(response.text()).resolves.toBe(ANSWER)
  })

  it("runs the calls on other tables, including one whose name starts with the failing table's, and leaves the answer unmarked", async () => {
    const database = createDatabase()
    const unmarked = answer()
    const results: unknown[] = []

    const response = await withFailingTable({
      handle: async () => {
        results.push(
          await database.prepare(USER_SQL).first(),
          await database.prepare(SIMILAR_TABLE_SQL).all(),
          await database.batch([database.prepare(USER_SQL)]),
        )

        return unmarked
      },

      request: requestFailing(FAILING_TABLE),
    })

    expect(results).toStrictEqual([USER_SQL, { results: [SIMILAR_TABLE_SQL] }, [USER_SQL]])
    expect(database.executed).toStrictEqual([USER_SQL, SIMILAR_TABLE_SQL, USER_SQL])
    expect(response).toBe(unmarked)
    expect(response.headers.has(TESTING.FAILED_TABLE_HEADER)).toBe(false)
  })

  it("runs every call in a request without the header, in one whose header is empty and outside any request", async () => {
    const database = createDatabase()
    const results: unknown[] = []
    const read = async (): Promise<Response> => {
      results.push(await database.prepare(SUBSCRIBER_SQL).first())

      return answer()
    }

    const responses = [
      await withFailingTable({ handle: read, request: new Request(APP_URL) }),
      await withFailingTable({ handle: read, request: requestFailing("") }),
    ]
    results.push(await database.prepare(SUBSCRIBER_SQL).first())

    expect(results).toStrictEqual([SUBSCRIBER_SQL, SUBSCRIBER_SQL, SUBSCRIBER_SQL])
    expect(responses.map(({ headers }) => headers.has(TESTING.FAILED_TABLE_HEADER))).toStrictEqual([false, false])
  })
})
