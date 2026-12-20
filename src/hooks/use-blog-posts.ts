import { useMatch } from "@tanstack/react-router"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

const NO_POSTS: readonly BlogPostSummary[] = []

export const useBlogPosts = (): readonly BlogPostSummary[] => {
  const index = useMatch({ from: "/_site/_marketing/blog/", select: ({ loaderData }) => loaderData, shouldThrow: false })
  const archive = useMatch({ from: "/_site/_marketing/blog/page/$page", select: ({ loaderData }) => loaderData, shouldThrow: false })

  return index?.posts ?? archive?.posts ?? NO_POSTS
}
