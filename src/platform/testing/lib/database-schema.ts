import { createTableRelationsHelpers, extractTablesRelationalConfig, getTableName } from "drizzle-orm"
import { type SQLiteTable, getTableConfig } from "drizzle-orm/sqlite-core"

import { present } from "~/src/platform/testing/lib/present"

import { codeUnitOrder } from "~/src/lib/sort-order"

export const foreignKeysOf = (table: SQLiteTable) =>
  getTableConfig(table).foreignKeys.map((foreignKey) => {
    const { columns, foreignColumns, foreignTable } = foreignKey.reference()

    return {
      columns: columns.map(({ name }) => name),
      onDelete: foreignKey.onDelete,
      parent: getTableName(foreignTable),
      parentColumns: foreignColumns.map(({ name }) => name),
    }
  })

export const relationsOf = ({ schema, table }: { readonly schema: Record<string, unknown>; readonly table: string }): string[] => {
  const { tables } = extractTablesRelationalConfig(schema, createTableRelationsHelpers)

  return Object.keys(present(tables[table]).relations).toSorted(codeUnitOrder)
}
