import type { JSX } from "react"

import { blogPosts } from "~/src/integrations/fumadocs/fumadocs.collections"

import { mdxComponents } from "~/src/presentation/components/custom/mdx"

const blogPostAt = (path: string) => {
  const post = blogPosts.get(path)
  if (post === undefined) {
    throw new Error(`No compiled blog post at ${path}`)
  }

  return post
}

const BlogContent = ({ path }: { readonly path: string }): JSX.Element => {
  const { body: Mdx } = blogPostAt(path)

  return <Mdx components={mdxComponents} />
}

export const blogContent = {
  preload: (path: string): Promise<void> => blogPostAt(path).preload(),
  useContent: (path: string): JSX.Element => <BlogContent path={path} />,
}
