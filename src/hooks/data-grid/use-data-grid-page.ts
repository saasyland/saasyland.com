import { keepPreviousData, queryOptions, skipToken, useQuery } from "@tanstack/react-query"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

const noPageQuery = <TData extends Table["row"]>() =>
  queryOptions<Table<TData>["page"]>({ queryFn: skipToken, queryKey: TABLE.QUERY_KEYS.NO_PAGE })

export const useDataGridPage = <TData extends Table["row"]>({
  data,
  query,
  request,
}: {
  readonly data: readonly TData[]
  readonly query: Table<TData>["query"] | undefined
  readonly request: Table["request"]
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
