import { useMemo, useState } from "react"

import { useRouter, useSearch } from "@tanstack/react-router"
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
import { knownView, viewSearch } from "~/src/integrations/tanstack-table/table.view"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import type { Pagination } from "~/src/modules/_core/types/pagination"

import { useDebouncedCallback } from "~/src/hooks/browser/use-debounced-callback"
import { useHistoryMove } from "~/src/hooks/browser/use-history-move"
import { useSearchDraft } from "~/src/hooks/browser/use-search-draft"

export const useDataGridState = <TData extends Table["row"]>({
  columns,
  id,
  pageSize,
  setPageSize,
}: Pick<Table<TData>["options"], "columns" | "id"> & {
  readonly pageSize: number
  readonly setPageSize: (pageSize: Pagination["pageSize"]) => void
}) => {
  const router = useRouter()
  const { tables } = useSearch({ strict: false })
  const view = useMemo(() => knownView({ columns, id, tables }), [columns, id, tables])
  const { columnFilters, globalFilter = "", pagination = { pageIndex: 0, pageSize }, sorting } = view
  const { draft, setDraft } = useSearchDraft(globalFilter)
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

  const show = (change: Table["view"]): void => {
    setRowSelection({})
    void router.navigate({ replace: true, resetScroll: false, search: viewSearch({ change, id }), to: "." })
  }

  const searching = useDebouncedCallback({
    delay: TABLE.TYPING_DELAY_MS,

    onSettled: (text: string) => {
      show({ globalFilter: text.trim() })
    },
  })

  useHistoryMove(() => {
    searching.cancel()
    setDraft(undefined)
    setRowSelection({})
  })

  return {
    clear: () => {
      searching.cancel()
      setDraft("")
      show({ columnFilters: [], globalFilter: "" })
    },

    onColumnFiltersChange: (updater: Updater<ColumnFiltersState>) => {
      show({ columnFilters: functionalUpdate(updater, columnFilters) })
    },

    onPaginationChange: (updater: Updater<PaginationState>) => {
      const next = functionalUpdate(updater, pagination)

      const size = PAGINATION.PAGE_SIZES.find((option) => option === next.pageSize && option !== pagination.pageSize)
      if (typeof size === "number") {
        setPageSize(size)
        show({})

        return
      }

      show(next.pageIndex > 0 || next.pageSize !== pageSize ? { pagination: next } : {})
    },

    onRowSelectionChange: setRowSelection,

    onSearch: (text: string) => {
      setDraft(text)
      searching.schedule(text)
    },

    onSortingChange: (updater: Updater<SortingState>) => {
      show({ sorting: functionalUpdate(updater, sorting) })
    },

    pagination,
    search: draft,
    show,
    state: { columnFilters, globalFilter, rowSelection, sorting },
    view,
  }
}
