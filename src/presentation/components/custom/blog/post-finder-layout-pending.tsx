import type { JSX, PropsWithChildren } from "react"

import { BLOG_FINDER_CLASSES, PostFinderPending } from "~/src/presentation/components/custom/blog/post-finder-pending"

export const PostFinderLayoutPending = ({ children }: PropsWithChildren): JSX.Element => (
  <div className={BLOG_FINDER_CLASSES.LAYOUT}>
    <PostFinderPending />
    <div className={BLOG_FINDER_CLASSES.MAIN}>{children}</div>
  </div>
)
