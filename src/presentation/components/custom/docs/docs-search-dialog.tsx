import type { JSX } from "react"

import { experimental_useSearch as useSearch } from "fumadocs-core/search/client"
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
} from "fumadocs-ui/components/dialog/search"
import type { SharedProps } from "fumadocs-ui/contexts/search"

import { searchDocs } from "~/src/integrations/fumadocs/fumadocs.search"

export const DocsSearchDialog = (props: SharedProps): JSX.Element => {
  const search = useSearch(searchDocs)

  return (
    <SearchDialog {...props} {...search}>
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
