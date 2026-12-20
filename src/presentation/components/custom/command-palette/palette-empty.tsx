import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { CommandEmpty } from "~/src/presentation/components/shadcn/command"

interface PaletteEmptyProps {
  readonly hint: string
  readonly isSearching?: boolean
  readonly query: string
}

export const PaletteEmpty = ({ hint, isSearching = false, query }: PaletteEmptyProps): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")

  if (isSearching) {
    return <CommandEmpty className="px-6 py-10 text-body-sm text-muted-foreground">{t("searching")}</CommandEmpty>
  }

  return (
    <CommandEmpty className="flex flex-col gap-1 px-6 py-10">
      <span className="text-body-sm text-foreground">{t("empty", { query: query.trim() })}</span>
      <span className="text-spec text-muted-foreground">{hint}</span>
    </CommandEmpty>
  )
}
