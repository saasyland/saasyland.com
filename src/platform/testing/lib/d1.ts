import { env } from "cloudflare:workers"

import type { SQLiteInsertValue, SQLiteTable } from "drizzle-orm/sqlite-core"
import { vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

interface PlanStep {
  readonly detail: string
}

const PAGE_LIMIT = /\blimit \?/u

export const insertEach = async <Table extends SQLiteTable>(table: Table, rows: readonly SQLiteInsertValue<Table>[]): Promise<void> => {
  for (const row of rows) {
    await db.insert(table).values(row)
  }
}

export const pagePlan = async (readPage: () => Promise<unknown>): Promise<string[]> => {
  const prepare = env.DB.prepare.bind(env.DB)
  const statements: { readonly query: string; readonly values: () => unknown[] }[] = []
  const prepared = vi.spyOn(env.DB, "prepare").mockImplementation((query) => {
    const statement = prepare(query)
    const bound = vi.spyOn(statement, "bind")
    statements.push({ query, values: () => bound.mock.calls[0] ?? [] })
    return statement
  })

  await readPage()
  prepared.mockRestore()

  const page = statements.find(({ query }) => PAGE_LIMIT.test(query))
  if (page === undefined) {
    throw new Error("The read prepared no statement with a LIMIT, so it read no page")
  }

  const { results } = await env.DB.prepare(`EXPLAIN QUERY PLAN ${page.query}`)
    .bind(...page.values())
    .all<PlanStep>()

  return results.map(({ detail }) => detail)
}
