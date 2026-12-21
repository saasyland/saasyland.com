import type { JSX, PropsWithChildren } from "react"

import { PostFinder } from "~/src/presentation/components/custom/blog/post-finder"
import { POST_FINDER_CLASSES } from "~/src/presentation/components/custom/blog/post-finder-styles"

export const PostFinderLayout = ({ children }: PropsWithChildren): JSX.Element => (
  <div className={POST_FINDER_CLASSES.LAYOUT}>
    <PostFinder />
    <div className={POST_FINDER_CLASSES.MAIN}>{children}</div>
  </div>
)
