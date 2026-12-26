import { QueryClient } from "@tanstack/react-query"
import { setTimeout } from "node:timers/promises"
import { describe, expect, it } from "vite-plus/test"

import { settleQueries } from "~/src/integrations/tanstack-query/query.settle"

import { attemptAsync } from "~/src/lib/errors/result"

const SESSION_KEY = ["session"]
const LICENSE_KEY = ["license"]

const createClient = (): QueryClient => new QueryClient({ defaultOptions: { queries: { retry: false } } })

const pendingFetch = ({ queryClient, queryKey }: { readonly queryClient: QueryClient; readonly queryKey: string[] }) => {
  const response = Promise.withResolvers<string>()
  const readResponse = () => response.promise
  const fetching = attemptAsync(() => queryClient.query({ queryFn: readResponse, queryKey }))

  return { fetching, response }
}

const NEXT_TASK_MS = 0

const nextTask = async (): Promise<void> => {
  await setTimeout(NEXT_TASK_MS)
}

describe("settleQueries", () => {
  it("resolves at once when no query is fetching", async () => {
    await expect(settleQueries(createClient())).resolves.toBeUndefined()
  })

  it("waits for every fetch in flight, failed ones included, and for the ones they start", async () => {
    const queryClient = createClient()
    const session = pendingFetch({ queryClient, queryKey: SESSION_KEY })
    const license = pendingFetch({ queryClient, queryKey: LICENSE_KEY })

    let settled = false
    const markSettled = async (): Promise<void> => {
      await settleQueries(queryClient)
      settled = true
    }
    const settling = markSettled()
    session.response.resolve("admin")
    await session.fetching
    const refetch = pendingFetch({ queryClient, queryKey: SESSION_KEY })
    license.response.reject(new Error("refused"))
    await license.fetching
    await nextTask()

    expect(settled).toBe(false)

    refetch.response.resolve("customer")
    await refetch.fetching

    await settling

    expect(settled).toBe(true)
    expect(queryClient.isFetching()).toBe(0)
  })
})
