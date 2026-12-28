import type { JSX } from "react"

import { Link } from "@tanstack/react-router"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"

import { blogPostLink } from "~/src/lib/blog/blog-link"

export const NoteTitleLink = ({ post }: { readonly post: Fumadocs["blogPostSummary"] }): JSX.Element => (
  <Link
    className="after:absolute after:inset-0 after:z-10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    {...blogPostLink(post.url)}
  >
    {post.title}
  </Link>
)
