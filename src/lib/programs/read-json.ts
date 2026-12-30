import { readFileSync } from "node:fs"
import type * as zod from "zod"

export const readJson = <TValue>({ path, schema }: { readonly path: URL | string; readonly schema: zod.ZodType<TValue> }): TValue =>
  schema.parse(JSON.parse(readFileSync(path, "utf8")))
