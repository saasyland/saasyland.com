import type { JSX } from "react"

import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
} from "@fumadocs/base-ui/components/dialog/search"
import type { SharedProps } from "@fumadocs/base-ui/contexts/search"
import { experimental_useSearch as useSearch } from "fumadocs-core/search/client"

import { searchDocs } from "~/src/lib/docs-search"

export const DocsSearchDialog = ({ dialogHandle, onOpenChange, open }: SharedProps): JSX.Element => {
  const search = useSearch(searchDocs)

  return (
    <SearchDialog {...search} dialogHandle={dialogHandle} onOpenChange={onOpenChange} open={open}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList className="**:[[role=option]]:rounded-sm" />
      </SearchDialogContent>
    </SearchDialog>
  )
}
