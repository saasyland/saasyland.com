import { env } from "cloudflare:workers"

import type { SQLiteInsertValue, SQLiteTable } from "drizzle-orm/sqlite-core"
import { vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

export const insertEach = async <Table extends SQLiteTable>({
  rows,
  table,
}: {
  readonly rows: readonly SQLiteInsertValue<Table>[]
  readonly table: Table
}): Promise<void> => {
  await Promise.all(rows.map((row) => db.insert(table).values(row)))
}

export const watchStatements = () => {
  const batches = vi.spyOn(env.DB, "batch")
  const statements = vi.spyOn(env.DB, "prepare")

  return () => ({
    alone: statements.mock.calls.length - batches.mock.calls.flatMap(([batch]) => batch).length,
    batches: batches.mock.calls.map(([batch]) => batch.length),
  })
}
