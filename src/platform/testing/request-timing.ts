import { AsyncLocalStorage } from "node:async_hooks"

import { type D1Binding, wrapD1 } from "~/src/platform/testing/d1-calls"

export const SLOW_REQUEST_MS = 2000

export const WAIT_DETAIL_CHARACTERS = 120

export const D1_WAIT = "D1"

interface Wait {
  readonly detail: string
  readonly label: string
  readonly ms: number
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

const totalOf = (waits: readonly Wait[]): number => waits.reduce((sum, { ms }) => sum + ms, 0)

const countLabels = (labels: readonly string[]): string =>
  [...Map.groupBy(labels, (label) => label)].map(([label, { length }]) => (length > 1 ? `${label} ×${String(length)}` : label)).join(", ")

export const describeSlowRequest = ({ alongside, label, ms, status, waits }: SlowRequest): string => {
  const groups = [...Map.groupBy(waits, (wait) => wait.label)]
    .map(([group, members]) => ({ count: members.length, group, ms: totalOf(members) }))
    .toSorted((first, second) => second.ms - first.ms)
    .map(({ count, group, ms: groupMs }) => `${group} ${String(groupMs)} ms in ${String(count)}`)
  const outside = `outside them ${String(Math.max(0, ms - totalOf(waits)))} ms`
  const slowest = waits
    .toSorted((first, second) => second.ms - first.ms)
    .slice(0, 1)
    .map((wait) => `; slowest ${wait.label} ${String(wait.ms)} ms: ${wait.detail}`)
  const neighbours = alongside.length > 0 ? `alongside ${String(alongside.length)}: ${countLabels(alongside)}` : "alone"

  return `[slow request] ${label} ${String(status)} ${String(ms)} ms: ${[...groups, outside].join(", ")}${slowest.join("")}; ${neighbours}`
}

export const timeWait = async <Result>({
  detail,
  label,
  wait,
}: {
  readonly detail: string
  readonly label: string
  readonly wait: () => Promise<Result>
}): Promise<Result> => {
  const request = requests.getStore()
  const started = Date.now()

  try {
    return await wait()
  } finally {
    request?.waits.push({ detail: shorten(detail), label, ms: Date.now() - started })
  }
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

  try {
    const response = await requests.run(request, handle)

    const ms = Date.now() - started
    if (ms > SLOW_REQUEST_MS) {
      report(describeSlowRequest({ ...request, ms, status: response.status }))
    }

    return response
  } finally {
    inFlight.delete(request)
  }
}

export const timeD1 = (database: D1Binding): void => {
  wrapD1({ database, wrap: ({ call, detail }) => timeWait({ detail, label: D1_WAIT, wait: call }) })
}
