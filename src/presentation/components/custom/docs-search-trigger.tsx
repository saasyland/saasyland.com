import type { JSX } from "react"

import { buttonVariants } from "@fumadocs/base-ui/components/ui/button"
import { useSearchContext } from "@fumadocs/base-ui/contexts/search"
import type { FullSearchTriggerProps, SearchTriggerProps } from "@fumadocs/base-ui/layouts/shared/slots/search-trigger"
import { Search } from "lucide-react"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { PALETTE_KEY } from "~/src/data/navigation.constants"

import { cn } from "~/src/lib/cn"

import { ModifierKey } from "~/src/presentation/components/custom/modifier-key"

const FULL_TRIGGER_CLASS =
  "inline-flex items-center gap-2 rounded-lg border bg-fd-secondary/50 p-1.5 ps-2 text-sm text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground data-focus-visible:outline-2 data-focus-visible:outline-ring"

export const DocsSearchTrigger = ({ className, size = "icon-sm" }: Pick<SearchTriggerProps, "className" | "size">): JSX.Element => {
  const { open, setOpenSearch } = useSearchContext()
  const t = useTranslations("fumadocs.search")

  return (
    <Button
      aria-expanded={open}
      aria-haspopup="dialog"
      aria-label={t("open")}
      className={cn(buttonVariants({ size, variant: "ghost" }), className)}
      data-search=""
      onPress={() => {
        setOpenSearch(true)
      }}
    >
      <Search aria-hidden />
    </Button>
  )
}

export const DocsFullSearchTrigger = ({ className }: Pick<FullSearchTriggerProps, "className">): JSX.Element => {
  const { open, setOpenSearch } = useSearchContext()
  const t = useTranslations("fumadocs.search")

  return (
    <Button
      aria-expanded={open}
      aria-haspopup="dialog"
      className={cn(FULL_TRIGGER_CLASS, className)}
      data-search-full=""
      onPress={() => {
        setOpenSearch(true)
      }}
    >
      <Search aria-hidden className="size-4" />
      {t("label")}
      <span className="ms-auto inline-flex gap-0.5">
        <kbd className="rounded-md border bg-fd-background px-1.5">
          <ModifierKey />
        </kbd>
        <kbd className="rounded-md border bg-fd-background px-1.5">{PALETTE_KEY}</kbd>
      </span>
    </Button>
  )
}
