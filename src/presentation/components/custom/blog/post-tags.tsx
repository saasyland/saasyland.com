import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { TEXT } from "~/src/modules/_core/constants/text"

interface PostTagsProps extends Omit<ComponentProps<"p">, "children"> {
  readonly tags: Fumadocs["blogPostSummary"]["tags"]
}

export const PostTags = ({ className, tags, ...props }: PostTagsProps): JSX.Element | undefined => {
  const t = useTranslations("pages.blog")

  if (tags.length === 0) {
    return
  }

  return (
    <p className={cn("text-label text-muted-foreground uppercase", className)} {...props}>
      {tags.map((tag) => t(`tags.${tag}`)).join(TEXT.SEPARATOR)}
    </p>
  )
}
