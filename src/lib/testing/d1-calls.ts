interface D1Call<TResult> {
  readonly call: () => Promise<TResult>
  readonly sql: readonly string[]
  readonly sqlMs?: (result: TResult) => readonly number[]
}

type WrapCall = <TResult>(call: D1Call<TResult>) => Promise<TResult>

const statementSql = new WeakMap<D1PreparedStatement, string>()

const statementMs = ({ meta }: D1Result): number => meta.duration

const wrapStatement = ({
  sql,
  statement,
  wrap,
}: {
  readonly sql: string
  readonly statement: D1PreparedStatement
  readonly wrap: WrapCall
}): D1PreparedStatement => {
  const all = statement.all.bind(statement)
  const bind = statement.bind.bind(statement)
  const first = statement.first.bind(statement)
  const raw = statement.raw.bind(statement)
  const run = statement.run.bind(statement)
  statementSql.set(statement, sql)

  return Object.assign(statement, {
    all: () => wrap({ call: () => all(), sql: [sql], sqlMs: (result) => [statementMs(result)] }),
    bind: (...values: Parameters<typeof bind>) => wrapStatement({ sql, statement: bind(...values), wrap }),
    first: (...options: Parameters<typeof first>) => wrap({ call: () => first(...options), sql: [sql] }),
    raw: (...options: Parameters<typeof raw>) => wrap({ call: () => raw(...options), sql: [sql] }),
    run: () => wrap({ call: () => run(), sql: [sql], sqlMs: (result) => [statementMs(result)] }),
  })
}

export const wrapD1 = ({ database, wrap }: { readonly database: D1Database; readonly wrap: WrapCall }): void => {
  const batch = database.batch.bind(database)
  const exec = database.exec.bind(database)
  const prepare = database.prepare.bind(database)

  Object.assign(database, {
    batch: (statements: D1PreparedStatement[]) =>
      wrap({
        call: () => batch(statements),
        sql: statements.map((statement) => statementSql.get(statement) ?? ""),
        sqlMs: (results) => results.map((result) => statementMs(result)),
      }),

    exec: (query: string) => wrap({ call: () => exec(query), sql: [query], sqlMs: ({ duration }) => [duration] }),
    prepare: (query: string) => wrapStatement({ sql: query, statement: prepare(query), wrap }),
  })
}
