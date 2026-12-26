import type { ComponentProps, JSX } from "react"

import { X } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { Button } from "~/src/presentation/components/shadcn/button"

import { POST_FINDER_CLASSES } from "~/src/presentation/styles/classes/blog"

interface PostFinderChipProps extends Omit<ComponentProps<typeof Button>, "children" | "name"> {
  readonly name: string
}

export const PostFinderChip = ({ name, ...props }: PostFinderChipProps): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  return (
    <Button
      aria-label={t("removeFilter", { filter: name })}
      className={cn(
        "h-7 shrink-0 cursor-pointer gap-1.5 rounded-full border-ring/50 bg-ring/10 px-2.5 text-body-sm font-normal text-foreground hover:bg-ring/15 dark:border-ring/50 dark:bg-ring/10 dark:hover:bg-ring/15",
        POST_FINDER_CLASSES.FOCUS,
        "data-focus-visible:outline-offset-2",
      )}
      size="sm"
      variant="outline"
      {...props}
    >
      {name}
      <X aria-hidden className="size-3.5 text-muted-foreground" />
    </Button>
  )
}
