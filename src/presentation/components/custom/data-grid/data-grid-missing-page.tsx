import type { JSX } from "react"

import { Navigate } from "@tanstack/react-router"

import { viewSearch } from "~/src/integrations/tanstack-table/table.view"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

export const DataGridMissingPage = (): JSX.Element | undefined => {
  const {
    meta: { id, isLoading, isRefreshing },
    table,
  } = useDataGridTable()
  const { pageIndex, pageSize } = table.state.pagination
  const lastPage = Math.max(table.getPageCount() - 1, 0)

  if (isLoading || isRefreshing || pageIndex <= lastPage) {
    return
  }

  return (
    <Navigate
      replace
      resetScroll={false}
      search={viewSearch({ change: lastPage > 0 ? { pagination: { pageIndex: lastPage, pageSize } } : {}, id })}
      to="."
    />
  )
}
