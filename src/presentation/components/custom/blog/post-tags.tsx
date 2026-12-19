import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { TEXT_SEPARATOR } from "~/src/presentation/theme/typography"

import { cn } from "~/src/lib/cn"

interface PostTagsProps extends Omit<ComponentProps<"p">, "children"> {
  readonly tags: BlogPostSummary["tags"]
}

export const PostTags = ({ className, tags, ...props }: PostTagsProps): JSX.Element | undefined => {
  const t = useTranslations("pages.blog")

  if (tags.length === 0) {
    return
  }

  return (
    <p className={cn("text-label text-muted-foreground uppercase", className)} {...props}>
      {tags.map((tag) => t(`tags.${tag}`)).join(TEXT_SEPARATOR)}
    </p>
  )
}
