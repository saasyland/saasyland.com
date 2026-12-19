import * as zod from "zod"

const D1_STATEMENT_METHODS = ["all", "first", "raw", "run"] as const

const D1_DATABASE_METHOD = { BATCH: "batch", EXEC: "exec" } as const

const D1_STATEMENT_PROBE = "SELECT 1"

export interface D1Binding {
  readonly prepare: (query: string) => object
}

export interface D1Call {
  readonly call: () => Promise<unknown>
  readonly detail: string
  readonly sql: readonly string[]
}

interface MethodCall {
  readonly args: readonly unknown[]
  readonly self: unknown
}

const sqlSchema = zod.union([zod.object({ statement: zod.string() }).transform(({ statement }) => statement), zod.string()])

const batchSchema = zod.array(zod.unknown())

const methodSchema = zod.custom<(...args: unknown[]) => unknown>((value) => typeof value === "function")

const prototypeSchema = zod.instanceof(Object)

const sqlOf = (value: unknown): string => sqlSchema.safeParse(value).data ?? ""

const single = ([query = ""]: readonly string[]): string => query

const batched = (sql: readonly string[]): string => `${sql[0] ?? ""} (batch of ${String(sql.length)})`

export const wrapD1 = ({ database, wrap }: { readonly database: D1Binding; readonly wrap: (call: D1Call) => Promise<unknown> }): void => {
  const statement = prototypeSchema.parse(Reflect.getPrototypeOf(database.prepare(D1_STATEMENT_PROBE)))
  const binding = prototypeSchema.parse(Reflect.getPrototypeOf(database))
  const kinds = [
    { describe: single, methods: D1_STATEMENT_METHODS, sql: ({ self }: MethodCall) => [sqlOf(self)], target: statement },
    {
      describe: batched,
      methods: [D1_DATABASE_METHOD.BATCH],
      sql: ({ args: [statements] }: MethodCall) => batchSchema.parse(statements).map((value) => sqlOf(value)),
      target: binding,
    },
    { describe: single, methods: [D1_DATABASE_METHOD.EXEC], sql: ({ args: [query] }: MethodCall) => [sqlOf(query)], target: binding },
  ]

  for (const { describe, methods, sql, target } of kinds) {
    for (const method of methods) {
      const original = methodSchema.parse(Reflect.get(target, method))
      Reflect.set(
        target,
        method,
        new Proxy(original, {
          apply: (callee, self: unknown, args: unknown[]): Promise<unknown> => {
            const statements = sql({ args, self })

            return wrap({
              call: (): Promise<unknown> => Promise.resolve(Reflect.apply(callee, self, args)),
              detail: describe(statements),
              sql: statements,
            })
          },
        }),
      )
    }
  }
}
