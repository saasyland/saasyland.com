import type { ComponentProps, JSX } from "react"

import { Link } from "@tanstack/react-router"

import { blogPostLink } from "~/src/lib/blog-link"
import { cn } from "~/src/lib/cn"
import { scrollIntoList } from "~/src/lib/scroll-into-list"

interface PostRailListProps extends ComponentProps<"ul"> {
  readonly activeUrl?: string
  readonly posts: readonly { readonly title: string; readonly url: string }[]
}

export const PostRailList = ({ activeUrl, className, posts, ...props }: PostRailListProps): JSX.Element => (
  <ul className={cn("custom-scrollbar relative overflow-y-auto overscroll-contain pr-3", className)} {...props}>
    {posts.map((item) => (
      <li key={item.url} {...(item.url === activeUrl && { ref: scrollIntoList })}>
        <Link
          className="block border-l border-border py-1.5 pl-4 text-body-sm text-pretty text-muted-foreground transition-colors duration-200 ease-exp hover:border-ring hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[status=active]:border-ring data-[status=active]:text-ring"
          {...blogPostLink(item.url)}
        >
          {item.title}
        </Link>
      </li>
    ))}
  </ul>
)
