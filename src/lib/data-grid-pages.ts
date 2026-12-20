import type { QueryClient } from "@tanstack/react-query"

import type { DataGridQuery, DataGridRequest, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"

interface EveryPage<TData extends DataGridRow> {
  readonly collected?: readonly TData[]
  readonly query: DataGridQuery<TData>
  readonly queryClient: QueryClient
  readonly request: DataGridRequest
}

export const fetchEveryPage = async <TData extends DataGridRow>({
  collected = [],
  query,
  queryClient,
  request,
}: EveryPage<TData>): Promise<readonly TData[]> => {
  const { rows, total } = await queryClient.query(query({ ...request, pageSize: MAX_PAGE_SIZE }))
  const fetched = [...collected, ...rows]

  if (fetched.length >= total || rows.length === 0) {
    return fetched
  }

  return fetchEveryPage({ collected: fetched, query, queryClient, request: { ...request, pageIndex: request.pageIndex + 1 } })
}
