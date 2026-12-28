import { useState } from "react"

import {
  type ColumnFiltersState,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
  type Updater,
  functionalUpdate,
} from "@tanstack/react-table"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import type { Pagination } from "~/src/modules/_core/types/pagination"

import { useDebouncedCallback } from "~/src/hooks/browser/use-debounced-callback"

const FRESH_QUERY: Table["queryState"] = { columnFilters: [], globalFilter: "", pageIndex: 0, rowSelection: {}, sorting: [] }

const FIRST_PAGE = { pageIndex: 0, rowSelection: {} }

export const useDataGridState = ({
  pageSize,
  setPageSize,
}: {
  readonly pageSize: number
  readonly setPageSize: (pageSize: Pagination["pageSize"]) => void
}) => {
  const [state, setState] = useState<Table["queryState"]>(FRESH_QUERY)
  const [search, setSearch] = useState("")
  const searching = useDebouncedCallback({
    delay: TABLE.TYPING_DELAY_MS,

    onSettled: (text: string) => {
      setState((previous) => ({ ...previous, ...FIRST_PAGE, globalFilter: text.trim() }))
    },
  })
  const pagination: PaginationState = { pageIndex: state.pageIndex, pageSize }

  return {
    clear: () => {
      searching.cancel()
      setSearch("")
      setState(({ sorting }) => ({ ...FRESH_QUERY, sorting }))
    },

    onColumnFiltersChange: (updater: Updater<ColumnFiltersState>) => {
      setState((previous) => ({ ...previous, ...FIRST_PAGE, columnFilters: functionalUpdate(updater, previous.columnFilters) }))
    },

    onPaginationChange: (updater: Updater<PaginationState>) => {
      const next = functionalUpdate(updater, pagination)

      const size = PAGINATION.PAGE_SIZES.find((option) => option === next.pageSize && option !== pageSize)
      if (typeof size === "number") {
        setPageSize(size)
        setState((previous) => ({ ...previous, ...FIRST_PAGE }))

        return
      }

      setState((previous) => ({ ...previous, pageIndex: next.pageIndex, rowSelection: {} }))
    },

    onRowSelectionChange: (updater: Updater<RowSelectionState>) => {
      setState((previous) => ({ ...previous, rowSelection: functionalUpdate(updater, previous.rowSelection) }))
    },

    onSearch: (text: string) => {
      setSearch(text)
      searching.schedule(text)
    },

    onSortingChange: (updater: Updater<SortingState>) => {
      setState((previous) => ({ ...previous, ...FIRST_PAGE, sorting: functionalUpdate(updater, previous.sorting) }))
    },

    pagination,
    search,
    state,
  }
}
