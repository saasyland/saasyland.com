import { AsyncLocalStorage } from "node:async_hooks"

import { type D1Binding, wrapD1 } from "~/src/platform/testing/d1-calls"

export const FAILING_TABLE_HEADER = "x-test-failing-table"

export const FAILED_TABLE_HEADER = "x-test-failed-table"

interface FailingRequest {
  readonly failed: Set<string>
  readonly table: string
}

const failingRequests = new AsyncLocalStorage<FailingRequest>()

export const failingTableMessage = (table: string): string => `The test Worker fails every D1 call on "${table}" in this request`

const reads = ({ sql, table }: { readonly sql: readonly string[]; readonly table: string }): boolean =>
  sql.some((statement) => statement.includes(`"${table}"`))

export const failTables = (database: D1Binding): void => {
  wrapD1({
    database,

    wrap: ({ call, sql }) => {
      const { failed, table } = failingRequests.getStore() ?? { failed: new Set<string>(), table: "" }
      if (table.length > 0 && reads({ sql, table })) {
        failed.add(table)

        return Promise.reject(new Error(failingTableMessage(table)))
      }

      return call()
    },
  })
}

export const withFailingTable = async ({
  handle,
  request,
}: {
  readonly handle: () => Promise<Response>
  readonly request: Request
}): Promise<Response> => {
  const table = request.headers.get(FAILING_TABLE_HEADER) ?? ""
  if (table.length === 0) {
    return handle()
  }

  const failed = new Set<string>()
  const response = await failingRequests.run({ failed, table }, handle)
  if (failed.size === 0) {
    return response
  }

  const marked = new Response(response.body, response)
  marked.headers.set(FAILED_TABLE_HEADER, table)

  return marked
}
