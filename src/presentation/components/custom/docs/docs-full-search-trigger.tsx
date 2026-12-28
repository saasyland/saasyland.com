import type { JSX } from "react"

import { useSearchContext } from "fumadocs-ui/contexts/search"
import type { FullSearchTriggerProps } from "fumadocs-ui/layouts/shared/slots/search-trigger"
import { Search } from "lucide-react"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { KEYBOARD_SHORTCUTS } from "~/src/modules/_core/constants/keyboard-shortcuts"

import { ModifierKey } from "~/src/presentation/components/custom/keyboard-shortcuts/modifier-key"

export const DocsFullSearchTrigger = ({ className }: Pick<FullSearchTriggerProps, "className">): JSX.Element => {
  const { open, setOpenSearch } = useSearchContext()
  const t = useTranslations("fumadocs.search")

  return (
    <Button
      aria-expanded={open}
      aria-haspopup="dialog"
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-lg border bg-fd-secondary/50 p-1.5 ps-2 text-sm text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground data-focus-visible:outline-2 data-focus-visible:outline-ring",
        className,
      )}
      data-search-full=""
      onPress={() => {
        setOpenSearch(true)
      }}
    >
      <Search aria-hidden className="size-4" />
      {t("label")}
      <span className="ms-auto inline-flex h-5.5 gap-0.5">
        <kbd className="rounded-md border bg-fd-background px-1.5">
          <ModifierKey />
        </kbd>
        <kbd className="rounded-md border bg-fd-background px-1.5">{KEYBOARD_SHORTCUTS.KEY.PALETTE}</kbd>
      </span>
    </Button>
  )
}
