import type { JSX, PropsWithChildren } from "react"

import { PostFinder } from "~/src/presentation/components/custom/blog/post-finder"
import { BLOG_FINDER_CLASSES } from "~/src/presentation/components/custom/blog/post-finder-pending"

export const PostFinderLayout = ({ children }: PropsWithChildren): JSX.Element => (
  <div className={BLOG_FINDER_CLASSES.LAYOUT}>
    <PostFinder />
    <div className={BLOG_FINDER_CLASSES.MAIN}>{children}</div>
  </div>
)
