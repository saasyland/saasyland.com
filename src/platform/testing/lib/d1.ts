import type { SQLiteInsertValue, SQLiteTable } from "drizzle-orm/sqlite-core"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

export const insertEach = async <Table extends SQLiteTable>(table: Table, rows: readonly SQLiteInsertValue<Table>[]): Promise<void> => {
  for (const row of rows) {
    await db.insert(table).values(row)
  }
}
