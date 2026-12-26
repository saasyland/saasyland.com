import { AsyncLocalStorage } from "node:async_hooks"
import * as zod from "zod"

import { attemptAsync } from "~/src/lib/errors/result"
import { type D1Binding, wrapD1 } from "~/src/lib/testing/d1-calls"

export const SLOW_REQUEST_MS = 2000

export const WAIT_DETAIL_CHARACTERS = 120

export const D1_WAIT = "D1"

interface Wait {
  readonly detail: string
  readonly label: string
  readonly ms: number
  readonly sqlMs: readonly number[]
}

interface TimedRequest {
  readonly alongside: string[]
  readonly label: string
  readonly waits: Wait[]
}

interface SlowRequest {
  readonly alongside: readonly string[]
  readonly label: string
  readonly ms: number
  readonly status: number
  readonly waits: readonly Wait[]
}

const requests = new AsyncLocalStorage<TimedRequest>()

const inFlight = new Set<TimedRequest>()

const shorten = (text: string): string => text.replaceAll(/\s+/gu, " ").trim().slice(0, WAIT_DETAIL_CHARACTERS)

const statementSqlMsSchema = zod.object({ meta: zod.object({ duration: zod.number() }) }).transform(({ meta }) => meta.duration)

const sqlMsSchema = zod.union([
  zod.array(statementSqlMsSchema),
  statementSqlMsSchema.transform((duration) => [duration]),
  zod.strictObject({ count: zod.number(), duration: zod.number() }).transform(({ duration }) => [duration]),
])

const sqlMsOf = (result: unknown): readonly number[] => sqlMsSchema.safeParse(result).data ?? []

const sumOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0)

const totalOf = (waits: readonly Wait[]): number => sumOf(waits.map(({ ms }) => ms))

const describeWaitSql = ({ sqlMs }: Wait): string => (sqlMs.length === 0 ? "" : ` (SQL ${sumOf(sqlMs)} ms)`)

const describeGroupSql = (waits: readonly Wait[]): string => {
  const reporting = waits.filter(({ sqlMs }) => sqlMs.length > 0)

  return reporting.length === 0 ? "" : ` (SQL ${sumOf(reporting.flatMap(({ sqlMs }) => sqlMs))} ms in ${reporting.length})`
}

const countLabels = (labels: readonly string[]): string =>
  [...Map.groupBy(labels, (label) => label)].map(([label, { length }]) => (length > 1 ? `${label} ×${length}` : label)).join(", ")

export const describeSlowRequest = ({ alongside, label, ms, status, waits }: SlowRequest): string => {
  const groups = [...Map.groupBy(waits, (wait) => wait.label)]
    .map(([name, members]) => ({ count: members.length, ms: totalOf(members), name, sql: describeGroupSql(members) }))
    .toSorted((first, second) => second.ms - first.ms)
    .map((group) => `${group.name} ${group.ms} ms in ${group.count}${group.sql}`)
  const outside = `outside them ${Math.max(0, ms - totalOf(waits))} ms`
  const slowest = waits
    .toSorted((first, second) => second.ms - first.ms)
    .slice(0, 1)
    .map((wait) => `; slowest ${wait.label} ${wait.ms} ms${describeWaitSql(wait)}: ${wait.detail}`)
  const neighbours = alongside.length === 0 ? "alone" : `alongside ${alongside.length}: ${countLabels(alongside)}`

  return `[slow request] ${label} ${status} ${ms} ms: ${[...groups, outside].join(", ")}${slowest.join("")}; ${neighbours}`
}

export const timeWait = async <Result>({
  detail,
  label,
  reportedSqlMs = () => [],
  wait,
}: {
  readonly detail: string
  readonly label: string
  readonly reportedSqlMs?: (result: Result) => readonly number[]
  readonly wait: () => Promise<Result>
}): Promise<Result> => {
  const request = requests.getStore()
  const started = Date.now()
  const waited = await attemptAsync(wait)
  const sqlMs = waited.ok ? reportedSqlMs(waited.value) : []
  request?.waits.push({ detail: shorten(detail), label, ms: Date.now() - started, sqlMs })

  if (waited.ok) {
    return waited.value
  }

  throw waited.error
}

export const timeRequest = async ({
  handle,
  label,
  report,
}: {
  readonly handle: () => Promise<Response>
  readonly label: string
  readonly report: (line: string) => void
}): Promise<Response> => {
  const request: TimedRequest = { alongside: [], label, waits: [] }
  for (const other of inFlight) {
    other.alongside.push(label)
    request.alongside.push(other.label)
  }

  inFlight.add(request)
  const started = Date.now()
  const response = await requests.run(request, handle).finally(() => {
    inFlight.delete(request)
  })

  const ms = Date.now() - started
  if (ms > SLOW_REQUEST_MS) {
    report(describeSlowRequest({ ...request, ms, status: response.status }))
  }

  return response
}

const describeSql = (sql: readonly string[]): string => {
  const [first = ""] = sql

  return sql.length === 1 ? first : `${first} (batch of ${sql.length})`
}

export const timeD1 = (database: D1Binding): void => {
  wrapD1({ database, wrap: ({ call, sql }) => timeWait({ detail: describeSql(sql), label: D1_WAIT, reportedSqlMs: sqlMsOf, wait: call }) })
}
