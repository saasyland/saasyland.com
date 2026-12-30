import { env } from "cloudflare:workers"

import { beforeAll, beforeEach, describe, expect, it } from "vite-plus/test"

import { wrapD1 } from "~/src/lib/testing/d1-calls"

const COUNT_SQL = 'select count(*) as "users" from "user"'
const NAME_SQL = 'select ? as "name"'
const NAME = "Ada"

interface Recorded {
  readonly reported: readonly number[]
  readonly sql: readonly string[]
}

const recorded: Recorded[] = []

const record = async <Result>({
  call,
  sql,
  sqlMs = () => [],
}: {
  readonly call: () => Promise<Result>
  readonly sql: readonly string[]
  readonly sqlMs?: (result: Result) => readonly number[]
}): Promise<Result> => {
  const result = await call()
  recorded.push({ reported: sqlMs(result), sql })

  return result
}

beforeAll(() => {
  wrapD1({ database: env.DB, wrap: record })
})

beforeEach(() => {
  recorded.length = 0
})

describe(wrapD1, () => {
  it("hands every call of a statement to the wrapper with its SQL and the SQL time that D1 reports, and returns what the call returns", async () => {
    const statement = env.DB.prepare(COUNT_SQL)

    await expect(statement.all()).resolves.toMatchObject({ results: [{ users: 0 }] })
    await expect(statement.first()).resolves.toMatchObject({ users: 0 })
    await expect(statement.first("users")).resolves.toBe(0)
    await expect(statement.raw()).resolves.toStrictEqual([[0]])
    await expect(statement.run()).resolves.toMatchObject({ success: true })
    expect(recorded).toStrictEqual([
      { reported: [0], sql: [COUNT_SQL] },
      { reported: [], sql: [COUNT_SQL] },
      { reported: [], sql: [COUNT_SQL] },
      { reported: [], sql: [COUNT_SQL] },
      { reported: [0], sql: [COUNT_SQL] },
    ])
  })

  it("keeps the SQL of a statement when values are bound to it", async () => {
    await expect(env.DB.prepare(NAME_SQL).bind(NAME).first("name")).resolves.toBe(NAME)
    expect(recorded).toStrictEqual([{ reported: [], sql: [NAME_SQL] }])
  })

  it("hands a batch over once, with the SQL and the time of each of its statements", async () => {
    const results = await env.DB.batch([env.DB.prepare(COUNT_SQL), env.DB.prepare(NAME_SQL).bind(NAME)])

    expect(results).toMatchObject([{ results: [{ users: 0 }] }, { results: [{ name: NAME }] }])
    expect(recorded).toStrictEqual([{ reported: [0, 0], sql: [COUNT_SQL, NAME_SQL] }])
  })

  it("hands over a query that runs without a statement", async () => {
    await expect(env.DB.exec(COUNT_SQL)).resolves.toStrictEqual({ count: 1, duration: 0 })
    expect(recorded).toStrictEqual([{ reported: [0], sql: [COUNT_SQL] }])
  })
})
