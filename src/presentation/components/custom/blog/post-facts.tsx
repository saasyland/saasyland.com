import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { PostDate } from "~/src/presentation/components/custom/blog/post-date"

interface PostFactsProps {
  readonly isUpdated?: boolean
  readonly post: Pick<BlogPostSummary, "date" | "readingTimeMinutes" | "updated">
}

export const PostFacts = ({ isUpdated = false, post }: PostFactsProps): JSX.Element => {
  const t = useTranslations("pages.blog.post")

  return (
    <p className="text-spec text-muted-foreground tabular-nums">
      <PostDate isUpdated={isUpdated} post={post} />
      <span aria-hidden className="mx-2 text-border">
        ·
      </span>
      <span className="whitespace-nowrap">{t("readingTime", { minutes: post.readingTimeMinutes })}</span>
    </p>
  )
}
