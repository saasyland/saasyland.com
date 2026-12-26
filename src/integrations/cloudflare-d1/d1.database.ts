import { type SqliteRemoteDatabase, drizzle } from "drizzle-orm/sqlite-proxy"
import * as zod from "zod"

import { D1_BATCH_MAX_BYTES } from "~/src/integrations/cloudflare-d1/d1.constants"
import { runCf } from "~/src/integrations/cloudflare-workers/workers.cli"
import { databaseId } from "~/src/integrations/cloudflare-workers/workers.config"

import type { Environment } from "~/src/modules/_core/constants/api"

import { PROCESS_OUTPUT } from "~/src/lib/programs/executables"

interface Statement {
  readonly params: readonly unknown[]
  readonly sql: string
}

const quoted = (text: string): string => `'${text.replaceAll("'", "''")}'`

const textLiteralSchema = zod.string().transform(quoted)
const literalSchema = zod.union([textLiteralSchema, zod.number(), zod.null()])
const rowSchema = zod.array(zod.unknown())
const resultsSchema = zod.object({ rows: zod.array(rowSchema) })
const responseSchema = zod.array(zod.object({ results: resultsSchema }))

const withLiterals = ({ params, sql }: Statement): { readonly sql: string } => {
  const literals = zod.array(literalSchema).parse(params)

  return { sql: String.raw({ raw: sql.split("?") }, ...literals) }
}

const batchesOf = (statements: readonly Statement[]) => {
  let batch = 0
  let bytes = 1

  return Map.groupBy(
    statements.map((statement) => withLiterals(statement)),
    (statement) => {
      const size = Buffer.byteLength(JSON.stringify(statement)) + 1

      if (bytes + size > D1_BATCH_MAX_BYTES) {
        batch += 1
        bytes = 1
      }

      bytes += size

      return batch
    },
  )
}

export const d1Database = (environment: Environment): SqliteRemoteDatabase => {
  const execute = async (statements: readonly Statement[]) => {
    const responses = await Array.fromAsync(batchesOf(statements).values(), async (batch) => {
      const response = await runCf({
        command: ["d1", "raw", databaseId(environment)],
        environment,
        options: ["--batch", JSON.stringify(batch)],
        stdout: PROCESS_OUTPUT.CAPTURE,
      })

      return responseSchema.parse(JSON.parse(response))
    })

    return responses.flat().map(({ results }) => results)
  }

  return drizzle(async (sql, params) => {
    const results = await execute([{ params, sql }])

    return { rows: results.flatMap(({ rows }) => rows) }
  }, execute)
}
