import { keepPreviousData, queryOptions, skipToken, useQuery } from "@tanstack/react-query"

import type { DataGridPage, DataGridQuery, DataGridRequest, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

const noPageQuery = <TData>() => queryOptions<DataGridPage<TData>>({ queryFn: skipToken, queryKey: ["data-grid"] })

export const useDataGridPage = <TData extends DataGridRow>({
  data,
  query,
  request,
}: {
  readonly data: readonly TData[]
  readonly query: DataGridQuery<TData> | undefined
  readonly request: DataGridRequest
}) => {
  const options = query?.(request) ?? noPageQuery<TData>()
  const page = useQuery({ ...options, placeholderData: keepPreviousData, throwOnError: true })

  return {
    isLoading: Boolean(query) && page.isPending,
    isRefreshing: page.isPlaceholderData,
    rows: page.data?.rows ?? data,
    total: page.data?.total,
  }
}
