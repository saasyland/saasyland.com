import type { JSX } from "react"

import { Search, X } from "lucide-react"
import { SearchField } from "react-aria-components"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "~/src/presentation/components/shadcn/input-group"

export const DataGridSearch = ({ label }: { readonly label: string }): JSX.Element => {
  const {
    meta: { onSearch, search },
  } = useDataGridTable()

  return (
    <SearchField aria-label={label} className="min-w-56 flex-1 basis-72" onChange={onSearch} value={search}>
      <InputGroup>
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          className="text-ellipsis [&::-webkit-search-cancel-button]:hidden"
          maxLength={PAGINATION.SEARCH_MAX_LENGTH}
          placeholder={label}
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
