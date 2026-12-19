import type { JSX } from "react"

import { compiledBlogPost } from "~/src/lib/blog-content"

import { mdxComponents } from "~/src/presentation/components/custom/mdx"

export const BlogContent = ({ path }: { readonly path: string }): JSX.Element => {
  const { body: Mdx } = compiledBlogPost(path)

  return <Mdx components={mdxComponents} />
}
