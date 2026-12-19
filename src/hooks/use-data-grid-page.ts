import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query"

import type { DataGridQuery, DataGridRequest, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

const CLIENT_QUERY_KEY = ["data-grid"]

export const useDataGridPage = <TData extends DataGridRow>({
  data,
  query,
  request,
}: {
  readonly data: readonly TData[]
  readonly query: DataGridQuery<TData> | undefined
  readonly request: DataGridRequest
}) => {
  const options = query?.(request)
  const page = useQuery({
    ...options,
    placeholderData: keepPreviousData,
    queryFn: options?.queryFn ?? skipToken,
    queryKey: options?.queryKey ?? CLIENT_QUERY_KEY,
    throwOnError: true,
  })

  return {
    isLoading: query !== undefined && page.isPending,
    isRefreshing: page.isPlaceholderData,
    rows: page.data?.rows ?? data,
    total: page.data?.total,
  }
}
