import { AsyncLocalStorage } from "node:async_hooks"
import * as zod from "zod"

export const SLOW_REQUEST_MS = 2000

export const WAIT_DETAIL_CHARACTERS = 120

export const D1_WAIT = "D1"

const D1_STATEMENT_METHODS = ["all", "first", "raw", "run"] as const

const D1_DATABASE_METHOD = { BATCH: "batch", EXEC: "exec" } as const

const D1_STATEMENT_PROBE = "SELECT 1"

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

interface D1Binding {
  readonly prepare: (query: string) => object
}

const requests = new AsyncLocalStorage<TimedRequest>()

const inFlight = new Set<TimedRequest>()

const sqlSchema = zod.union([zod.object({ statement: zod.string() }).transform(({ statement }) => statement), zod.string()])

const batchSchema = zod.array(zod.unknown())

const methodSchema = zod.custom<(...args: unknown[]) => unknown>((value) => typeof value === "function")

const prototypeSchema = zod.instanceof(Object)

const sqlOf = (value: unknown): string => sqlSchema.safeParse(value).data ?? ""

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

const timeMethods = ({
  detail,
  methods,
  target,
}: {
  readonly detail: (call: { readonly args: readonly unknown[]; readonly self: unknown }) => string
  readonly methods: readonly string[]
  readonly target: object
}): void => {
  for (const method of methods) {
    const original = methodSchema.parse(Reflect.get(target, method))
    Reflect.set(
      target,
      method,
      new Proxy(original, {
        apply: (callee, self: unknown, args: unknown[]): Promise<unknown> =>
          timeWait({
            detail: detail({ args, self }),
            label: D1_WAIT,
            wait: (): Promise<unknown> => Promise.resolve(Reflect.apply(callee, self, args)),
          }),
      }),
    )
  }
}

const describeBatch = ({ args: [statements] }: { readonly args: readonly unknown[] }): string => {
  const batch = batchSchema.parse(statements)

  return `${sqlOf(batch[0])} (batch of ${String(batch.length)})`
}

export const timeD1 = (database: D1Binding): void => {
  const statement = prototypeSchema.parse(Reflect.getPrototypeOf(database.prepare(D1_STATEMENT_PROBE)))
  const binding = prototypeSchema.parse(Reflect.getPrototypeOf(database))

  timeMethods({ detail: ({ self }) => sqlOf(self), methods: D1_STATEMENT_METHODS, target: statement })
  timeMethods({ detail: describeBatch, methods: [D1_DATABASE_METHOD.BATCH], target: binding })
  timeMethods({ detail: ({ args: [query] }) => sqlOf(query), methods: [D1_DATABASE_METHOD.EXEC], target: binding })
}
