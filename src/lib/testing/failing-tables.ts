import { AsyncLocalStorage } from "node:async_hooks"

import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"

import { wrapD1 } from "~/src/lib/testing/d1-calls"

const failingRequests = new AsyncLocalStorage<{
  readonly failed: Set<string>
  readonly table: string
}>()

export const failingTableMessage = (table: string): string => `The test Worker fails every D1 call on "${table}" in this request`

const reads = ({ sql, table }: { readonly sql: readonly string[]; readonly table: string }): boolean =>
  sql.some((statement) => statement.includes(`"${table}"`))

export const failTables = (database: Testing["d1Binding"]): void => {
  wrapD1({
    database,

    wrap: ({ call, sql }) => {
      const failing = failingRequests.getStore()
      if (failing && reads({ sql, table: failing.table })) {
        failing.failed.add(failing.table)

        return Promise.reject(new Error(failingTableMessage(failing.table)))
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
  const table = request.headers.get(TESTING.FAILING_TABLE_HEADER)
  if (!table) {
    return handle()
  }

  const failed = new Set<string>()
  const response = await failingRequests.run({ failed, table }, handle)
  if (failed.size === 0) {
    return response
  }

  const marked = new Response(response.body, response)
  marked.headers.set(TESTING.FAILED_TABLE_HEADER, table)

  return marked
}
