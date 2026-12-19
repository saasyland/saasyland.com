import { blogPosts } from "~/src/integrations/fumadocs/fumadocs.collections"

type CompiledBlogPost = NonNullable<ReturnType<typeof blogPosts.get>>

export const compiledBlogPost = (path: string): CompiledBlogPost => {
  const post = blogPosts.get(path)
  if (post === undefined) {
    throw new Error(`No compiled blog post at ${path}`)
  }

  return post
}

export const preloadBlogContent = (path: string): Promise<void> => compiledBlogPost(path).preload()
