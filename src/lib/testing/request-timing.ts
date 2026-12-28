import { AsyncLocalStorage } from "node:async_hooks"

import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { totalOf } from "~/src/lib/collections/total"
import { attemptAsync } from "~/src/lib/errors/result"
import { wrapD1 } from "~/src/lib/testing/d1-calls"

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

const requests = new AsyncLocalStorage<TimedRequest>()

const inFlight = new Set<TimedRequest>()

const shorten = (text: string): string => text.replaceAll(/\s+/gu, " ").trim().slice(0, TESTING.WAIT_DETAIL_CHARACTERS)

const sqlMsOf = (result: unknown): readonly number[] => testingZodSchemas.sqlMs.safeParse(result).data ?? []

const msOf = (waits: readonly Wait[]): number => totalOf({ rows: waits, value: ({ ms }) => ms })

const sqlMsIn = (waits: readonly Wait[]): number => totalOf({ rows: waits.flatMap(({ sqlMs }) => sqlMs), value: (ms) => ms })

const describeWaitSql = (wait: Wait): string => (wait.sqlMs.length === 0 ? "" : ` (SQL ${sqlMsIn([wait])} ms)`)

const describeGroupSql = (waits: readonly Wait[]): string => {
  const reporting = waits.filter(({ sqlMs }) => sqlMs.length > 0)

  return reporting.length === 0 ? "" : ` (SQL ${sqlMsIn(reporting)} ms in ${reporting.length})`
}

const countLabels = (labels: readonly string[]): string =>
  [...Map.groupBy(labels, (label) => label)].map(([label, { length }]) => (length > 1 ? `${label} ×${length}` : label)).join(", ")

export const describeSlowRequest = ({
  alongside,
  label,
  ms,
  status,
  waits,
}: {
  readonly alongside: readonly string[]
  readonly label: string
  readonly ms: number
  readonly status: number
  readonly waits: readonly Wait[]
}): string => {
  const groups = [...Map.groupBy(waits, (wait) => wait.label)]
    .map(([name, members]) => ({ count: members.length, ms: msOf(members), name, sql: describeGroupSql(members) }))
    .toSorted((first, second) => second.ms - first.ms)
    .map((group) => `${group.name} ${group.ms} ms in ${group.count}${group.sql}`)
  const outside = `outside them ${Math.max(0, ms - msOf(waits))} ms`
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
  if (ms > TESTING.SLOW_REQUEST_MS) {
    report(describeSlowRequest({ ...request, ms, status: response.status }))
  }

  return response
}

const describeSql = (sql: readonly string[]): string => {
  const [first = ""] = sql

  return sql.length === 1 ? first : `${first} (batch of ${sql.length})`
}

export const timeD1 = (database: Testing["d1Binding"]): void => {
  wrapD1({
    database,
    wrap: ({ call, sql }) => timeWait({ detail: describeSql(sql), label: TESTING.D1_WAIT, reportedSqlMs: sqlMsOf, wait: call }),
  })
}
