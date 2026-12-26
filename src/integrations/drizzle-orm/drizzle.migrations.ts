import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

export const readMigrations = (directory: string): { readonly name: string; readonly sql: string }[] =>
  readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .toSorted(codeUnitOrder)
    .map((name) => ({ name, sql: readFileSync(join(directory, name), "utf8") }))
