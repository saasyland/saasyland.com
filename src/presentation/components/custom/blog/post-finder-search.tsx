import type { ComponentProps, JSX } from "react"

import { SearchIcon, X } from "lucide-react"
import { SearchField } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "~/src/presentation/components/shadcn/input-group"

interface PostFinderSearchProps extends ComponentProps<typeof SearchField> {
  readonly value: string
}

export const PostFinderSearch = ({ value, ...props }: PostFinderSearchProps): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  return (
    <SearchField aria-label={t("search")} className="min-w-0 flex-1" value={value} {...props}>
      <InputGroup className="h-10 bg-card/60 dark:bg-card/60">
        <InputGroupAddon>
          <SearchIcon aria-hidden className="size-4" />
        </InputGroupAddon>
        <InputGroupInput className="text-body-sm [&::-webkit-search-cancel-button]:hidden" placeholder={t("search")} />
        {value.length > 0 && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton aria-label={t("clearSearch")} size="icon-xs">
              <X aria-hidden />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
    </SearchField>
  )
}
