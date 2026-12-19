import type { ReactNode } from "react"

import { PostTime } from "~/src/presentation/components/custom/blog/post-time"

export const POST_TIME_TAGS = {
  time: (chunks: ReactNode) => <PostTime>{chunks}</PostTime>,
}
