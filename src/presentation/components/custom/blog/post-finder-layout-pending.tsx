import type { JSX, PropsWithChildren } from "react"

import { POST_FINDER_CLASSES } from "~/src/presentation/theme/post-finder"

import { PostFinderPending } from "~/src/presentation/components/custom/blog/post-finder-pending"

export const PostFinderLayoutPending = ({ children }: PropsWithChildren): JSX.Element => (
  <div className={POST_FINDER_CLASSES.LAYOUT}>
    <PostFinderPending />
    <div className={POST_FINDER_CLASSES.MAIN}>{children}</div>
  </div>
)
