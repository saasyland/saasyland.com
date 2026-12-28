import type { ComponentProps, JSX } from "react"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { scrollIntoList } from "~/src/lib/browser/scroll-into-list"

import { PostRailItem } from "~/src/presentation/components/custom/blog/post-rail-item"

interface PostRailListProps extends Omit<ComponentProps<"ul">, "children"> {
  readonly activeUrl?: string
  readonly posts: readonly Pick<Fumadocs["blogPostSummary"], "title" | "url">[]
}

export const PostRailList = ({ activeUrl, className, posts, ...props }: PostRailListProps): JSX.Element => (
  <ul className={cn("custom-scrollbar relative overflow-y-auto overscroll-contain pr-3", className)} {...props}>
    {posts.map((post) => {
      if (post.url === activeUrl) {
        return <PostRailItem key={post.url} post={post} ref={scrollIntoList} />
      }

      return <PostRailItem key={post.url} post={post} />
    })}
  </ul>
)
