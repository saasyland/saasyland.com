import { drizzle } from "drizzle-orm/sqlite-proxy"
import * as zod from "zod"

import { databaseId, localStateArguments } from "~/src/platform/cloudflare-config"
import { EXECUTABLE_VARIABLE, PROCESS_OUTPUT, configuredExecutable, runProcess } from "~/src/platform/executables"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { foldInSequence } from "~/src/lib/sequence"

export const D1_ENVIRONMENTS = [ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.TEST, ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION] as const

export type D1Environment = (typeof D1_ENVIRONMENTS)[number]

export const sqlBuilder = drizzle(() => Promise.resolve({ rows: [] }))

export const BATCH_MAX_BYTES = 262_144

const LAST = -1
const PARAMETER = "?"
const SQL_NULL = "NULL"

const sqlParameterSchema = zod.union([zod.string(), zod.number(), zod.null()])
const rowSchema = zod.array(zod.unknown())
const resultSchema = zod.object({ columns: zod.array(zod.string()), rows: zod.array(rowSchema) })
const statementResultSchema = zod.object({ results: resultSchema })
const outputSchema = zod.array(statementResultSchema)

export const sqlLiteral = (value: unknown): string => {
  const parameter = sqlParameterSchema.parse(value)
  if (parameter === null) {
    return SQL_NULL
  }

  return typeof parameter === "number" ? String(parameter) : `'${parameter.replaceAll("'", "''")}'`
}

export const inline = ({ params, sql }: { params: unknown[]; sql: string }): string => {
  const pending = [...params]

  return sql.replaceAll(PARAMETER, () => sqlLiteral(pending.shift()))
}

const batchJson = (statements: readonly string[]): string => JSON.stringify(statements.map((sql) => ({ sql })))

export const batchesOf = (statements: readonly string[]): string[][] => {
  const batches: string[][] = []
  for (const statement of statements) {
    const current = batches.at(LAST)
    if (current === undefined || Buffer.byteLength(batchJson([...current, statement])) > BATCH_MAX_BYTES) {
      batches.push([statement])
    } else {
      current.push(statement)
    }
  }

  return batches
}

export const rowsOf = ({ columns, rows }: zod.infer<typeof resultSchema>): Record<string, unknown>[] =>
  rows.map((row) => Object.fromEntries(columns.map((column, index) => [column, row[index]])))

const executeBatch = async ({
  environment,
  statements,
}: {
  readonly environment: D1Environment
  readonly statements: readonly string[]
}): Promise<Record<string, unknown>[][]> => {
  const { status, stdout: output } = await runProcess({
    args: ["exec", "cf", "d1", "raw", databaseId(environment), "--batch", batchJson(statements), ...localStateArguments(environment)],
    command: configuredExecutable(EXECUTABLE_VARIABLE.VP),
    stdin: "inherit",
    stdout: PROCESS_OUTPUT.CAPTURE,
  })
  if (status !== 0) {
    throw new Error(`cf d1 raw failed on the ${environment} database. Run cf auth login with an account that can write to it.`)
  }

  return outputSchema.parse(JSON.parse(output)).map(({ results }) => rowsOf(results))
}

export const executeD1 = ({
  environment,
  statements,
}: {
  readonly environment: D1Environment
  readonly statements: readonly string[]
}): Promise<Record<string, unknown>[][]> =>
  foldInSequence<readonly string[], Record<string, unknown>[][]>({
    initial: [],
    items: batchesOf(statements),
    step: async (results, batch) => [...results, ...(await executeBatch({ environment, statements: batch }))],
  })
