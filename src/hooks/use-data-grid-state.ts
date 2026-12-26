import { useState } from "react"

import {
  type ColumnFiltersState,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
  type Updater,
  functionalUpdate,
} from "@tanstack/react-table"

import { DATA_GRID_TYPING_DELAY_MS } from "~/src/integrations/tanstack-table/table.constants"

import { PAGE_SIZES, type PageSize } from "~/src/modules/_core/constants/pagination"

import { useDebouncedCallback } from "~/src/hooks/use-debounced-callback"

export interface DataGridQueryState {
  readonly columnFilters: ColumnFiltersState
  readonly globalFilter: string
  readonly pageIndex: number
  readonly rowSelection: RowSelectionState
  readonly sorting: SortingState
}

const FRESH_QUERY: DataGridQueryState = { columnFilters: [], globalFilter: "", pageIndex: 0, rowSelection: {}, sorting: [] }

const FIRST_PAGE = { pageIndex: 0, rowSelection: {} }

export const useDataGridState = ({
  pageSize,
  setPageSize,
}: {
  readonly pageSize: number
  readonly setPageSize: (pageSize: PageSize) => void
}) => {
  const [state, setState] = useState<DataGridQueryState>(FRESH_QUERY)
  const [search, setSearch] = useState("")
  const searching = useDebouncedCallback({
    callback: (text: string) => {
      setState((previous) => ({ ...previous, ...FIRST_PAGE, globalFilter: text.trim() }))
    },

    delay: DATA_GRID_TYPING_DELAY_MS,
  })
  const pagination: PaginationState = { pageIndex: state.pageIndex, pageSize }

  return {
    clear: () => {
      searching.cancel()
      setSearch("")
      setState((previous) => ({ ...previous, ...FIRST_PAGE, columnFilters: [], globalFilter: "" }))
    },

    onColumnFiltersChange: (updater: Updater<ColumnFiltersState>) => {
      setState((previous) => ({ ...previous, ...FIRST_PAGE, columnFilters: functionalUpdate(updater, previous.columnFilters) }))
    },

    onPaginationChange: (updater: Updater<PaginationState>) => {
      const next = functionalUpdate(updater, pagination)

      const size = PAGE_SIZES.find((option) => option === next.pageSize && option !== pageSize)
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
