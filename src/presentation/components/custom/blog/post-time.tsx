import { type JSX, type PropsWithChildren, use } from "react"

import { PostTimeContext } from "~/src/presentation/components/custom/blog/post-time-context"

export const PostTime = ({ children }: PropsWithChildren): JSX.Element => <time {...use(PostTimeContext)}>{children}</time>
