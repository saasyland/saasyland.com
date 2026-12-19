import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { POST_FINDER_CLASSES } from "~/src/presentation/theme/post-finder"

import { PostRailList } from "~/src/presentation/components/custom/blog/post-rail-list"

interface PostFinderIndexListProps {
  readonly posts: readonly BlogPostSummary[]
}

export const PostFinderIndexList = ({ posts }: PostFinderIndexListProps): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  if (posts.length === 0) {
    return <p className="mt-3 border-l border-border py-1.5 pl-4 text-body-sm text-muted-foreground">{t("matches", { count: 0 })}</p>
  }

  return <PostRailList className={POST_FINDER_CLASSES.INDEX_LIST} posts={posts} />
}
