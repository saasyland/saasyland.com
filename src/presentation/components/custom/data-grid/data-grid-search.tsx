import type { JSX } from "react"

import { Search, X } from "lucide-react"
import { SearchField } from "react-aria-components"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "~/src/presentation/components/shadcn/input-group"

export const DataGridSearch = (): JSX.Element | undefined => {
  const {
    meta: { onSearch, search, searchLabel },
  } = useDataGridTable()

  if (searchLabel) {
    return (
      <SearchField aria-label={searchLabel} className="min-w-56 flex-1 basis-72" onChange={onSearch} value={search}>
        <InputGroup>
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            className="text-ellipsis [&::-webkit-search-cancel-button]:hidden"
            maxLength={PAGINATION.SEARCH_MAX_LENGTH}
            placeholder={searchLabel}
          />
          {Boolean(search) && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs">
                <X aria-hidden />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
      </SearchField>
    )
  }
}
