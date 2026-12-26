import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"

import { compiledBlogPost } from "~/src/integrations/fumadocs/fumadocs.blog-content"

import { mdxComponents } from "~/src/presentation/components/custom/mdx/mdx-components"

const route = getRouteApi("/_site/_marketing/blog/$")

export const BlogContent = (): JSX.Element => {
  const { post } = route.useLoaderData()
  const content = compiledBlogPost(post.path)

  return <content.body components={mdxComponents} />
}
