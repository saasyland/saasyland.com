import type { BlogIndex, BlogPost } from "~/src/integrations/fumadocs/fumadocs.indexes"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { BLOG_HIGHLIGHTS, FEATURED_BLOG_POSTS } from "~/src/data/blog"

import { formatPostText } from "~/src/lib/post-text"

import { ROUTES } from "~/src/routes"

export const toBlogPostSummary = ({ locale, post }: { readonly locale: SupportedLocale; readonly post: BlogPost }) => ({
  date: post.date,
  image: post.image,
  imageAlt: post.imageAlt,
  readingTimeMinutes: post.readingTimeMinutes,
  summary: post.summary,
  tags: post.tags,
  title: formatPostText({ locale, text: post.title }),
  updated: post.updated,
  url: localizePathname({ locale, pathname: post.url }),
})

export type BlogPostSummary = ReturnType<typeof toBlogPostSummary>

export const toBlogPostCard = ({ locale, post }: { readonly locale: SupportedLocale; readonly post: BlogPost }) => ({
  ...toBlogPostSummary({ locale, post }),
  imageSrcSet: post.imageSrcSet,
})

export type BlogPostCard = ReturnType<typeof toBlogPostCard>

export const toBlogPostLink = ({ locale, post }: { readonly locale: SupportedLocale; readonly post: BlogPost }) => ({
  title: formatPostText({ locale, text: post.title }),
  url: localizePathname({ locale, pathname: post.url }),
})

const RELATED_POSTS = 3

export const relatedBlogPosts = ({
  locale,
  post,
  posts,
}: {
  readonly locale: SupportedLocale
  readonly post: BlogPost
  readonly posts: BlogIndex
}): BlogPostSummary[] => {
  const tags = new Set(post.tags)
  const sharedTags = (other: BlogPost): number => other.tags.filter((tag) => tags.has(tag)).length

  return posts
    .filter((other) => other.url !== post.url)
    .toSorted((first, second) => sharedTags(second) - sharedTags(first))
    .slice(0, RELATED_POSTS)
    .map((other) => toBlogPostSummary({ locale, post: other }))
}

export const featuredBlogPosts = (posts: BlogIndex): BlogIndex =>
  FEATURED_BLOG_POSTS.flatMap((slug) => posts.filter(({ url }) => url === `${ROUTES.BLOG.INDEX}/${slug}`))

export const blogNotes = (posts: BlogIndex) => {
  const [featuredLead] = featuredBlogPosts(posts)
  const [newestPost] = posts
  const lead = featuredLead ?? newestPost

  return { latest: posts.filter((post) => post !== lead).slice(0, BLOG_HIGHLIGHTS.LATEST), lead }
}

const lastChange = ({ date, updated = date }: Pick<BlogPost, "date" | "updated">): number => new Date(updated).getTime()

export const isRevised = (post: Pick<BlogPost, "date" | "updated">): boolean => lastChange(post) > new Date(post.date).getTime()

export const blogHighlights = (posts: BlogIndex) => {
  const featured = featuredBlogPosts(posts)
  const shown = new Set(featured.map(({ url }) => url))
  const latest = posts.filter(({ url }) => !shown.has(url)).slice(0, BLOG_HIGHLIGHTS.LATEST)
  for (const { url } of latest) {
    shown.add(url)
  }

  const updated = posts
    .filter((post) => !shown.has(post.url) && isRevised(post))
    .toSorted((first, second) => lastChange(second) - lastChange(first))
    .slice(0, BLOG_HIGHLIGHTS.UPDATED)

  return { featured, latest, updated }
}
