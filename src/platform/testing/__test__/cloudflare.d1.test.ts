import { env } from "cloudflare:workers"

import { Miniflare } from "miniflare"
import { DatabaseSync } from "node:sqlite"
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test"

import { D1_MISSING_FUNCTIONS, D1_REFUSAL, D1_REFUSED_FUNCTIONS } from "~/src/platform/testing/mocks/cloudflare"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { readWorker } from "~/scripts/cloudflare-config"

const D1_MAX_STATEMENT_BYTES = 100_000
const D1_MAX_BOUND_PARAMETERS = 100
const MODULE = "index.js"
const TABLE = "d1_contract"
const STATEMENT_SHELL = "select '' as text"
const TRANSACTION_STATEMENTS = ["BEGIN", "BEGIN TRANSACTION", "COMMIT", "END", "ROLLBACK", "SAVEPOINT contract", "RELEASE contract"]

const localD1 = new Miniflare({
  workers: [
    {
      config: {
        compatibilityDate: readWorker(ENVIRONMENT.TEST).compatibilityDate,
        env: { DB: { id: "d1-contract", type: "d1" } },
        manifest: { mainModule: MODULE, modules: { [MODULE]: { contents: "export default {}", type: "esm" } } },
        name: "d1-contract",
      },
    },
  ],
})

const SQLITE_FUNCTIONS = new DatabaseSync(":memory:")
  .prepare("select distinct name, narg from pragma_function_list order by name")
  .all()
  .map((row) => ({ arguments: Math.max(Number(row["narg"]), 0), name: String(row["name"]) }))

const databases = async (): Promise<readonly [double: D1Database, d1: D1Database]> => {
  const { DB } = await localD1.getBindings<{ DB: D1Database }>()
  return [env.DB, DB]
}

const refusalOf = async (run: () => Promise<unknown>): Promise<string> => {
  try {
    await run()
    return ""
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

const callOf = ({ arguments: count, name }: { readonly arguments: number; readonly name: string }): string =>
  `select ${name}(${Array.from({ length: count }, () => "1").join(", ")})`

const isFunctionRefusal = (refusal: string): boolean =>
  refusal.startsWith(D1_REFUSAL.FUNCTION) || refusal.startsWith(D1_REFUSAL.MISSING_FUNCTION)

const refusedFunctions = async (database: D1Database): Promise<string[]> => {
  const outcomes = await Array.fromAsync(SQLITE_FUNCTIONS, async (sqliteFunction) => ({
    name: sqliteFunction.name,
    refusal: await refusalOf(() => database.prepare(callOf(sqliteFunction)).all()),
  }))
  return [...new Set(outcomes.filter(({ refusal }) => isFunctionRefusal(refusal)).map(({ name }) => name))]
}

const statementOf = (bytes: number): string => `select '${"x".repeat(bytes - STATEMENT_SHELL.length)}' as text`

const placeholders = (count: number): string => `select ${Array.from({ length: count }, () => "?").join(", ")}`

const numbers = (count: number): number[] => Array.from({ length: count }, (_, index) => index)

const batchChanges = async (database: D1Database) => {
  const results = await database.batch([
    database.prepare(`insert into ${TABLE} (name) values ('contract')`),
    database.prepare(`select name from ${TABLE}`),
  ])
  return results.map(({ meta }) => ({ changed: meta.changed_db, changes: meta.changes, rowId: meta.last_row_id }))
}

beforeAll(async () => {
  for (const database of await databases()) {
    await database.prepare(`create table ${TABLE} (id integer primary key, name text)`).run()
  }
})

afterAll(async () => {
  await localD1.dispose()
})

describe("the D1 test double against local D1 in workerd", () => {
  it.each(TRANSACTION_STATEMENTS)("refuses %s, as D1 does", async (statement) => {
    for (const database of await databases()) {
      await expect(database.prepare(statement).run()).rejects.toThrow(D1_REFUSAL.TRANSACTION)
    }
  })

  it("refuses the SQLite functions D1 refuses or lacks, and runs every other one", async () => {
    const [double, d1] = await databases()
    const refusedByD1 = await refusedFunctions(d1)

    expect(await refusedFunctions(double)).toStrictEqual(refusedByD1)
    expect(refusedByD1).toStrictEqual(
      [...new Set(SQLITE_FUNCTIONS.map(({ name }) => name))].filter(
        (name) => D1_REFUSED_FUNCTIONS.has(name) || D1_MISSING_FUNCTIONS.has(name),
      ),
    )
  })

  it("names a missing column of a row it reads, and reads nothing from no row, as D1 does", async () => {
    for (const database of await databases()) {
      await expect(database.prepare(`select id from ${TABLE} where id = 0`).first("missing")).resolves.toBeNull()
      await expect(database.prepare("select 1 as present").first("missing")).rejects.toThrow(`${D1_REFUSAL.COLUMN_NOT_FOUND} (missing)`)
    }
  })

  it("runs a statement of D1's maximum length and refuses a longer one", async () => {
    for (const database of await databases()) {
      await expect(database.prepare(statementOf(D1_MAX_STATEMENT_BYTES)).first("text")).resolves.toHaveLength(
        D1_MAX_STATEMENT_BYTES - STATEMENT_SHELL.length,
      )
      await expect(database.prepare(statementOf(D1_MAX_STATEMENT_BYTES + 1)).first()).rejects.toThrow(D1_REFUSAL.STATEMENT_LENGTH)
    }
  })

  it("binds D1's maximum number of parameters and refuses one more when it runs", async () => {
    for (const database of await databases()) {
      const atLimit = database.prepare(placeholders(D1_MAX_BOUND_PARAMETERS)).bind(...numbers(D1_MAX_BOUND_PARAMETERS))
      const overLimit = database.prepare(placeholders(D1_MAX_BOUND_PARAMETERS + 1)).bind(...numbers(D1_MAX_BOUND_PARAMETERS + 1))

      await expect(atLimit.raw()).resolves.toHaveLength(1)
      await expect(overLimit.raw()).rejects.toThrow(D1_REFUSAL.PARAMETERS)
    }
  })

  it("reports what each statement of a batch changed, as D1 does", async () => {
    const [double, d1] = await databases()

    expect(await batchChanges(double)).toStrictEqual(await batchChanges(d1))
  })
})
