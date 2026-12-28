import type { ComponentProps, JSX } from "react"

import { Link } from "@tanstack/react-router"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"

import { blogPostLink } from "~/src/lib/blog/blog-link"

interface PostRailItemProps extends Omit<ComponentProps<"li">, "children"> {
  readonly post: Pick<Fumadocs["blogPostSummary"], "title" | "url">
}

export const PostRailItem = ({ post: { title, url }, ...props }: PostRailItemProps): JSX.Element => (
  <li {...props}>
    <Link
      className="block border-l border-border py-1.5 pl-4 text-body-sm text-pretty text-muted-foreground transition-colors duration-200 ease-exp hover:border-ring hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[status=active]:border-ring data-[status=active]:text-ring"
      {...blogPostLink(url)}
    >
      {title}
    </Link>
  </li>
)
