import type { JSX, PropsWithChildren } from "react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { PostFinder } from "~/src/presentation/components/custom/blog/post-finder"
import { BLOG_FINDER_CLASSES } from "~/src/presentation/components/custom/blog/post-finder-pending"

interface PostFinderLayoutProps extends PropsWithChildren {
  readonly posts: readonly BlogPostSummary[]
}

export const PostFinderLayout = ({ children, posts }: PostFinderLayoutProps): JSX.Element => (
  <div className={BLOG_FINDER_CLASSES.LAYOUT}>
    <PostFinder posts={posts} />
    <div className={BLOG_FINDER_CLASSES.MAIN}>{children}</div>
  </div>
)
