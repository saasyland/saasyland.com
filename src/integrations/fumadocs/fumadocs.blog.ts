import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { formatPostText } from "~/src/lib/blog/post-text"

import { ROUTES } from "~/src/routes"

export const toBlogPostSummary = ({ locale, post }: { readonly locale: I18n["locale"]; readonly post: Fumadocs["blogPost"] }) => ({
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

export const toBlogPostCard = ({ locale, post }: { readonly locale: I18n["locale"]; readonly post: Fumadocs["blogPost"] }) => ({
  ...toBlogPostSummary({ locale, post }),
  imageSrcSet: post.imageSrcSet,
})

export const toBlogPostLink = ({ locale, post }: { readonly locale: I18n["locale"]; readonly post: Fumadocs["blogPost"] }) => ({
  title: formatPostText({ locale, text: post.title }),
  url: localizePathname({ locale, pathname: post.url }),
})

interface PostAmongOthers {
  readonly locale: I18n["locale"]
  readonly post: Fumadocs["blogPost"]
  readonly posts: Fumadocs["blogIndex"]
}

export const relatedBlogPosts = ({ locale, post, posts }: PostAmongOthers): Fumadocs["blogPostSummary"][] => {
  const tags = new Set(post.tags)
  const sharedTags = (other: Fumadocs["blogPost"]): number => other.tags.filter((tag) => tags.has(tag)).length

  return posts
    .filter((other) => other.url !== post.url)
    .toSorted((first, second) => sharedTags(second) - sharedTags(first))
    .slice(0, FUMADOCS.RELATED_POSTS_COUNT)
    .map((other) => toBlogPostSummary({ locale, post: other }))
}

export const toBlogPostPage = ({ locale, post, posts }: PostAmongOthers) => ({
  ...toBlogPostCard({ locale, post }),
  description: post.description,
  path: post.path,
  related: relatedBlogPosts({ locale, post, posts }),
  toc: post.toc,
})

export const featuredBlogPosts = (posts: Fumadocs["blogIndex"]): Fumadocs["blogIndex"] => {
  const byUrl = new Map(posts.map((post) => [post.url, post]))

  return BLOG.FEATURED_POSTS.flatMap((slug) => byUrl.get(`${ROUTES.BLOG.INDEX}/${slug}`) ?? [])
}

export const blogNotes = (posts: Fumadocs["blogIndex"]) => {
  const [lead] = [...featuredBlogPosts(posts), ...posts]

  return { latest: posts.filter((post) => post !== lead).slice(0, BLOG.HIGHLIGHTS.LATEST), lead }
}

const lastChange = ({ date, updated = date }: Pick<Fumadocs["blogPost"], "date" | "updated">): number => new Date(updated).getTime()

export const isRevised = (post: Pick<Fumadocs["blogPost"], "date" | "updated">): boolean => lastChange(post) > new Date(post.date).getTime()

export const blogHighlights = ({ locale, posts }: { readonly locale: I18n["locale"]; readonly posts: Fumadocs["blogIndex"] }) => {
  const featured = featuredBlogPosts(posts)
  const shown = new Set(featured.map(({ url }) => url))
  const latest = posts.filter(({ url }) => !shown.has(url)).slice(0, BLOG.HIGHLIGHTS.LATEST)
  for (const { url } of latest) {
    shown.add(url)
  }

  const updated = posts
    .filter((post) => !shown.has(post.url) && isRevised(post))
    .toSorted((first, second) => lastChange(second) - lastChange(first))
    .slice(0, BLOG.HIGHLIGHTS.UPDATED)

  return {
    featured: featured.map((post) => toBlogPostCard({ locale, post })),
    latest: latest.map((post) => toBlogPostSummary({ locale, post })),
    updated: updated.map((post) => toBlogPostSummary({ locale, post })),
  }
}
