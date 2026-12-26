import * as zod from "zod"

const D1_STATEMENT_METHODS = ["all", "first", "raw", "run"] as const

const D1_STATEMENT_PROBE = "SELECT 1"

export interface D1Binding {
  readonly prepare: (query: string) => object
}

export interface D1Call {
  readonly call: () => Promise<unknown>
  readonly sql: readonly string[]
}

type WrapCall = (call: D1Call) => Promise<unknown>

interface MethodCall {
  readonly args: readonly unknown[]
  readonly self: unknown
}

interface WrappedMethod {
  readonly method: string
  readonly readSql: (call: MethodCall) => readonly string[]
  readonly target: object
  readonly wrap: WrapCall
}

const sqlSchema = zod.union([zod.object({ statement: zod.string() }).transform(({ statement }) => statement), zod.string()])

const batchSchema = zod.array(zod.unknown())

const methodSchema = zod.custom<(...args: unknown[]) => unknown>((value) => typeof value === "function")

const prototypeSchema = zod.instanceof(Object)

const sqlOf = (value: unknown): string => sqlSchema.safeParse(value).data ?? ""

const wrapMethod = ({ method, readSql, target, wrap }: WrappedMethod): void => {
  const original = methodSchema.parse(Reflect.get(target, method))

  const wrapped = new Proxy(original, {
    apply: (callee, self: unknown, args: unknown[]) =>
      wrap({ call: () => Promise.resolve(Reflect.apply(callee, self, args)), sql: readSql({ args, self }) }),
  })
  Reflect.set(target, method, wrapped)
}

export const wrapD1 = ({ database, wrap }: { readonly database: D1Binding; readonly wrap: WrapCall }): void => {
  const statement = prototypeSchema.parse(Reflect.getPrototypeOf(database.prepare(D1_STATEMENT_PROBE)))
  const binding = prototypeSchema.parse(Reflect.getPrototypeOf(database))

  for (const method of D1_STATEMENT_METHODS) {
    wrapMethod({ method, readSql: ({ self }) => [sqlOf(self)], target: statement, wrap })
  }

  wrapMethod({
    method: "batch",
    readSql: ({ args: [statements] }) => batchSchema.parse(statements).map((prepared) => sqlOf(prepared)),
    target: binding,
    wrap,
  })
  wrapMethod({ method: "exec", readSql: ({ args: [query] }) => [sqlOf(query)], target: binding, wrap })
}
