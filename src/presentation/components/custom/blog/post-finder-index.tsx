import { type JSX, useId } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { useBlogMatches } from "~/src/hooks/use-blog-matches"

import { POST_FINDER_CLASSES } from "~/src/presentation/theme/blog"

import { BLOG_FINDER_CLASSES } from "~/src/presentation/components/custom/blog/post-finder-pending"
import { PostRailList } from "~/src/presentation/components/custom/blog/post-rail"

interface PostFinderIndexProps {
  readonly posts: readonly BlogPostSummary[]
  readonly query: string
}

export const PostFinderIndex = ({ posts, query }: PostFinderIndexProps): JSX.Element => {
  const t = useTranslations("pages.blog")
  const format = useFormatter()
  const titleId = useId()

  const { isFiltered, matches } = useBlogMatches({ posts, query })

  return (
    <nav aria-labelledby={titleId} className={BLOG_FINDER_CLASSES.INDEX}>
      <div className="flex shrink-0 items-baseline justify-between gap-3">
        <p className={POST_FINDER_CLASSES.LABEL} id={titleId}>
          {t("post.rail")}
        </p>
        <p className="text-spec text-muted-foreground tabular-nums">
          {!isFiltered && format.number(posts.length)}
          {isFiltered && t("archive.indexCount", { shown: matches.length, total: posts.length })}
        </p>
      </div>
      {matches.length > 0 && <PostRailList className={BLOG_FINDER_CLASSES.INDEX_LIST} posts={matches} />}
      {matches.length === 0 && (
        <p className="mt-3 border-l border-border py-1.5 pl-4 text-body-sm text-muted-foreground">{t("archive.matches", { count: 0 })}</p>
      )}
    </nav>
  )
}
