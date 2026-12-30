import { readFileSync } from "node:fs"
import type * as zod from "zod"

import { jsonZodSchemas } from "~/src/modules/_core/zod/json"

export const readJsonLines = <TValue>({ path, schema }: { readonly path: string; readonly schema: zod.ZodType<TValue> }): TValue =>
  schema.parse(
    readFileSync(path, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => jsonZodSchemas.text().parse(line)),
  )
