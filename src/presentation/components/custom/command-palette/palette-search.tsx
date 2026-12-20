import type { ComponentProps, JSX } from "react"

import { LoaderCircle, Search } from "lucide-react"
import { Input, SearchField } from "react-aria-components"

interface PaletteSearchProps extends Omit<ComponentProps<typeof SearchField>, "children"> {
  readonly isSearching?: boolean
  readonly label: string
}

export const PaletteSearch = ({ isSearching = false, label, ...props }: PaletteSearchProps): JSX.Element => (
  <SearchField aria-label={label} autoFocus className="flex items-center gap-3 border-b border-border px-4" {...props}>
    <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
    <Input
      className="h-13 w-full min-w-0 bg-transparent text-body text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      placeholder={label}
    />
    {isSearching && <LoaderCircle aria-hidden className="size-4 shrink-0 animate-spin text-muted-foreground" strokeWidth={1.75} />}
  </SearchField>
)
