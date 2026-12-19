import { type JSX, useId } from "react"

import { useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { POST_FINDER_CLASSES } from "~/src/presentation/theme/blog"

import { countBlogTags } from "~/src/lib/blog-archive"

import { PostFinderTopicGroup } from "~/src/presentation/components/custom/blog/post-finder-topic-group"

export const PostFinderTopicOptions = ({ posts }: { readonly posts: readonly BlogPostSummary[] }): JSX.Element => {
  const t = useTranslations("pages.blog.archive")
  const labelId = useId()

  return (
    <div className="shrink-0">
      <p className={POST_FINDER_CLASSES.LABEL} id={labelId}>
        {t("topics")}
      </p>
      <PostFinderTopicGroup aria-labelledby={labelId} topics={countBlogTags(posts)} total={posts.length} />
    </div>
  )
}
