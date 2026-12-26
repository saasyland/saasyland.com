import type { SQLiteInsertValue, SQLiteTable } from "drizzle-orm/sqlite-core"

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
