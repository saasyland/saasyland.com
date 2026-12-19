import type { JSX } from "react"

import { Search, X } from "lucide-react"
import { SearchField } from "react-aria-components"

import { SEARCH_MAX_LENGTH } from "~/src/modules/_core/constants/pagination"

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "~/src/presentation/components/shadcn/input-group"

export const DataGridSearch = ({
  label,
  onSearch,
  search,
}: {
  readonly label: string
  readonly onSearch: (text: string) => void
  readonly search: string
}): JSX.Element => (
  <SearchField aria-label={label} className="min-w-56 flex-1 basis-72" onChange={onSearch} value={search}>
    <InputGroup>
      <InputGroupAddon>
        <Search aria-hidden />
      </InputGroupAddon>
      <InputGroupInput className="[&::-webkit-search-cancel-button]:hidden" maxLength={SEARCH_MAX_LENGTH} placeholder={label} />
      {search.length > 0 && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs">
            <X aria-hidden />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  </SearchField>
)
