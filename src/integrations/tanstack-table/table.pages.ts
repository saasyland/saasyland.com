import type { QueryClient } from "@tanstack/react-query"

import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

export const fetchEveryPage = async <TData extends Table["row"]>({
  collected = [],
  query,
  queryClient,
  request,
}: {
  readonly collected?: readonly TData[]
  readonly query: Table<TData>["query"]
  readonly queryClient: QueryClient
  readonly request: Table["request"]
}): Promise<readonly TData[]> => {
  const { rows, total } = await queryClient.query(query({ ...request, pageSize: PAGINATION.PAGE_SIZE.MAX }))
  const fetched = [...collected, ...rows]

  if (fetched.length >= total || rows.length === 0) {
    return fetched
  }

  return fetchEveryPage({ collected: fetched, query, queryClient, request: { ...request, pageIndex: request.pageIndex + 1 } })
}
