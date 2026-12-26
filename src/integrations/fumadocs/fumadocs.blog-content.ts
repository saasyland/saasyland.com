import { blogPosts } from "~/src/integrations/fumadocs/fumadocs.collections"

export const compiledBlogPost = (path: string): NonNullable<ReturnType<typeof blogPosts.get>> => {
  const post = blogPosts.get(path)
  if (post) {
    return post
  }

  throw new Error(`No compiled blog post at ${path}`)
}

export const preloadBlogContent = (path: string): Promise<void> => compiledBlogPost(path).preload()
