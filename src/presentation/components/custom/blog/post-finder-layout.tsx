import type { JSX, PropsWithChildren } from "react"

import { POST_FINDER_CLASSES } from "~/src/presentation/theme/post-finder"

import { PostFinder } from "~/src/presentation/components/custom/blog/post-finder"

export const PostFinderLayout = ({ children }: PropsWithChildren): JSX.Element => (
  <div className={POST_FINDER_CLASSES.LAYOUT}>
    <PostFinder />
    <div className={POST_FINDER_CLASSES.MAIN}>{children}</div>
  </div>
)
