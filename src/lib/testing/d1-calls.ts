import type { Testing } from "~/src/modules/_core/types/testing"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

const D1_STATEMENT_METHODS = ["all", "first", "raw", "run"] as const

const D1_STATEMENT_PROBE = "SELECT 1"

type WrapCall = (call: { readonly call: () => Promise<unknown>; readonly sql: readonly string[] }) => Promise<unknown>

const sqlOf = (value: unknown): string => testingZodSchemas.sql.safeParse(value).data ?? ""

const wrapMethod = ({
  method,
  readSql,
  target,
  wrap,
}: {
  readonly method: string
  readonly readSql: (call: { readonly args: readonly unknown[]; readonly self: unknown }) => readonly string[]
  readonly target: object
  readonly wrap: WrapCall
}): void => {
  const original = testingZodSchemas.method.parse(Reflect.get(target, method))

  const wrapped = new Proxy(original, {
    apply: (callee, self: unknown, args: unknown[]) =>
      wrap({ call: () => Promise.resolve(Reflect.apply(callee, self, args)), sql: readSql({ args, self }) }),
  })
  Reflect.set(target, method, wrapped)
}

export const wrapD1 = ({ database, wrap }: { readonly database: Testing["d1Binding"]; readonly wrap: WrapCall }): void => {
  const statement = testingZodSchemas.prototype.parse(Reflect.getPrototypeOf(database.prepare(D1_STATEMENT_PROBE)))
  const binding = testingZodSchemas.prototype.parse(Reflect.getPrototypeOf(database))

  for (const method of D1_STATEMENT_METHODS) {
    wrapMethod({ method, readSql: ({ self }) => [sqlOf(self)], target: statement, wrap })
  }

  wrapMethod({
    method: "batch",
    readSql: ({ args: [statements] }) => testingZodSchemas.batch.parse(statements).map((prepared) => sqlOf(prepared)),
    target: binding,
    wrap,
  })
  wrapMethod({ method: "exec", readSql: ({ args: [query] }) => [sqlOf(query)], target: binding, wrap })
}
