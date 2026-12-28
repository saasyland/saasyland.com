import { type SqliteRemoteDatabase, drizzle } from "drizzle-orm/sqlite-proxy"

import { D1 } from "~/src/integrations/cloudflare-d1/d1.constants"
import { d1ZodSchemas } from "~/src/integrations/cloudflare-d1/d1.zod"
import { runCf } from "~/src/integrations/cloudflare-workers/workers.cli"
import { databaseId } from "~/src/integrations/cloudflare-workers/workers.config"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Environment } from "~/src/modules/_core/types/environment"

interface Statement {
  readonly params: readonly unknown[]
  readonly sql: string
}

const withLiterals = ({ params, sql }: Statement): { readonly sql: string } => {
  const literals = d1ZodSchemas.literals.parse(params)

  return { sql: String.raw({ raw: sql.split("?") }, ...literals) }
}

const batchesOf = (statements: readonly Statement[]) => {
  let batch = 0
  let bytes = 1

  return Map.groupBy(
    statements.map((statement) => withLiterals(statement)),
    (statement) => {
      const size = Buffer.byteLength(JSON.stringify(statement)) + 1

      if (bytes + size > D1.BATCH_MAX_BYTES) {
        batch += 1
        bytes = 1
      }

      bytes += size

      return batch
    },
  )
}

export const d1Database = (environment: Environment["name"]): SqliteRemoteDatabase => {
  const execute = async (statements: readonly Statement[]) => {
    const responses = await Array.fromAsync(batchesOf(statements).values(), async (batch) => {
      const response = await runCf({
        command: ["d1", "raw", databaseId(environment)],
        environment,
        options: ["--batch", JSON.stringify(batch)],
        stdout: PROGRAMS.OUTPUT.CAPTURE,
      })

      return d1ZodSchemas.response.parse(JSON.parse(response))
    })

    return responses.flat().map(({ results }) => results)
  }

  return drizzle(async (sql, params) => {
    const results = await execute([{ params, sql }])

    return { rows: results.flatMap(({ rows }) => rows) }
  }, execute)
}
