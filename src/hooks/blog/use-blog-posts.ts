import { useLoaderData } from "@tanstack/react-router"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"

const NO_POSTS: readonly Fumadocs["blogPostSummary"][] = []

export const useBlogPosts = (): readonly Fumadocs["blogPostSummary"][] =>
  useLoaderData({ select: (page) => page?.posts ?? NO_POSTS, strict: false })
