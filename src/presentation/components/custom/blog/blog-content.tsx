import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"

import { compiledBlogPost } from "~/src/lib/blog-content"

import { mdxComponents } from "~/src/presentation/components/custom/mdx"

const route = getRouteApi("/_site/_marketing/blog/$")

export const BlogContent = (): JSX.Element => {
  const { post } = route.useLoaderData()
  const compiled = compiledBlogPost(post.path)

  return <compiled.body components={mdxComponents} />
}
