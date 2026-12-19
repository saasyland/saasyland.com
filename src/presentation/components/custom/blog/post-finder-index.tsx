import { type JSX, useId } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { useBlogMatches } from "~/src/hooks/use-blog-matches"
import { useBlogPosts } from "~/src/hooks/use-blog-posts"

import { PostFinderIndexList } from "~/src/presentation/components/custom/blog/post-finder-index-list"
import { PostFinderLabel } from "~/src/presentation/components/custom/blog/post-finder-label"
import { BLOG_FINDER_CLASSES } from "~/src/presentation/components/custom/blog/post-finder-pending"

interface PostFinderIndexProps {
  readonly query: string
}

export const PostFinderIndex = ({ query }: PostFinderIndexProps): JSX.Element => {
  const t = useTranslations("pages.blog")
  const format = useFormatter()
  const titleId = useId()
  const posts = useBlogPosts()

  const { isFiltered, matches } = useBlogMatches(query)

  return (
    <nav aria-labelledby={titleId} className={BLOG_FINDER_CLASSES.INDEX}>
      <div className="flex shrink-0 items-baseline justify-between gap-3">
        <PostFinderLabel id={titleId}>{t("post.rail")}</PostFinderLabel>
        <p className="text-spec text-muted-foreground tabular-nums">
          {isFiltered ? t("archive.indexCount", { shown: matches.length, total: posts.length }) : format.number(posts.length)}
        </p>
      </div>
      <PostFinderIndexList posts={matches} />
    </nav>
  )
}
