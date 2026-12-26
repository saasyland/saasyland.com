import type { JSX } from "react"

import { buttonVariants } from "fumadocs-ui/components/ui/button"
import { useSearchContext } from "fumadocs-ui/contexts/search"
import type { SearchTriggerProps } from "fumadocs-ui/layouts/shared/slots/search-trigger"
import { Search } from "lucide-react"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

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
