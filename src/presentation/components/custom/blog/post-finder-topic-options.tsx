import { type JSX, useId } from "react"

import { useTranslations } from "use-intl/react"

import { useBlogPosts } from "~/src/hooks/blog/use-blog-posts"

import { countBlogTags } from "~/src/lib/blog/blog-archive"

import { PostFinderLabel } from "~/src/presentation/components/custom/blog/post-finder-label"
import { PostFinderTopicGroup } from "~/src/presentation/components/custom/blog/post-finder-topic-group"

export const PostFinderTopicOptions = (): JSX.Element => {
  const t = useTranslations("pages.blog.archive")
  const labelId = useId()
  const posts = useBlogPosts()

  return (
    <div className="shrink-0">
      <PostFinderLabel id={labelId}>{t("topics")}</PostFinderLabel>
      <PostFinderTopicGroup aria-labelledby={labelId} topics={countBlogTags(posts)} total={posts.length} />
    </div>
  )
}
