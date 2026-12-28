import * as zod from "zod"

const quoted = (text: string): string => `'${text.replaceAll("'", "''")}'`

const textLiteral = zod.string().transform(quoted)

const literals = zod.array(zod.union([textLiteral, zod.number(), zod.null()]))

const row = zod.array(zod.unknown())

const results = zod.object({ rows: zod.array(row) })

const response = zod.array(zod.object({ results }))

export const d1ZodSchemas = {
  literals,
  response,
}
