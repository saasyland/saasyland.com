import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { PostRailList } from "~/src/presentation/components/custom/blog/post-rail-list"

interface PostFinderIndexListProps {
  readonly posts: readonly BlogPostSummary[]
}

export const PostFinderIndexList = ({ posts }: PostFinderIndexListProps): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  if (posts.length === 0) {
    return <p className="mt-3 border-l border-border py-1.5 pl-4 text-body-sm text-muted-foreground">{t("matches", { count: 0 })}</p>
  }

  return (
    <PostRailList
      className="-mr-3 min-h-0 flex-1 scroll-pt-3 scroll-pb-10 [mask-image:linear-gradient(to_bottom,transparent,#000_0.75rem,#000_calc(100%-2.5rem),transparent)] pt-3 pb-10"
      posts={posts}
    />
  )
}
