import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { BLOG_ARCHIVE, BLOG_SORT, BLOG_TAGS, type BlogAuthor, type BlogSort, type BlogTag } from "~/src/data/blog"

import type { PageSequence } from "~/src/lib/seo"
import { firstDifference } from "~/src/lib/sort-order"

import { ROUTES } from "~/src/routes"

export const blogAuthorPath = (author: BlogAuthor): string => `${ROUTES.AUTHORS}/${author}`

export const blogArchivePageCount = (posts: number): number => Math.max(BLOG_ARCHIVE.FIRST_PAGE, Math.ceil(posts / BLOG_ARCHIVE.PAGE_SIZE))

export const blogArchivePath = (page: number): string =>
  page > BLOG_ARCHIVE.FIRST_PAGE ? `${ROUTES.BLOG.INDEX}/${BLOG_ARCHIVE.PAGE_SEGMENT}/${String(page)}` : ROUTES.BLOG.INDEX

export const blogArchivePage = <TPost>({ page, posts }: { readonly page: number; readonly posts: readonly TPost[] }): TPost[] =>
  posts.slice((page - BLOG_ARCHIVE.FIRST_PAGE) * BLOG_ARCHIVE.PAGE_SIZE, page * BLOG_ARCHIVE.PAGE_SIZE)

export const blogArchiveSequence = ({ page, pages }: { page: number; pages: number }): PageSequence => ({
  ...(page < pages && { next: blogArchivePath(page + 1) }),
  ...(page > BLOG_ARCHIVE.FIRST_PAGE && { previous: blogArchivePath(page - 1) }),
})

type ArchivePost = Pick<BlogPostSummary, "date" | "readingTimeMinutes" | "summary" | "tags" | "title" | "updated">

type SortKey = (post: ArchivePost) => number

const LATIN_DIACRITICS = /[̀-ͯ]/gu
const WHITESPACE = /\s+/u

const time = (date: string): number => new Date(date).getTime()

const newest: SortKey = (post) => -time(post.date)

const lastChange: SortKey = (post) => -time(post.updated ?? post.date)

const readingTime: SortKey = (post) => post.readingTimeMinutes

const SORT_KEYS: Record<BlogSort, readonly SortKey[]> = {
  [BLOG_SORT.NEWEST]: [newest],
  [BLOG_SORT.READING_TIME]: [readingTime, newest],
  [BLOG_SORT.UPDATED]: [lastChange, newest],
}

export const normalizeSearchText = ({ locale, text }: { locale: SupportedLocale; text: string }): string =>
  text.normalize("NFKD").replaceAll(LATIN_DIACRITICS, "").toLocaleLowerCase(locale)

export const searchTerms = ({ locale, query }: { locale: SupportedLocale; query: string }): string[] =>
  normalizeSearchText({ locale, text: query })
    .split(WHITESPACE)
    .filter((term) => term.length > 0)

export const sortBlogPosts = <TPost extends ArchivePost>({
  posts,
  sort,
}: {
  readonly posts: readonly TPost[]
  readonly sort: BlogSort
}): TPost[] => posts.toSorted((first, second) => firstDifference(...SORT_KEYS[sort].map((key) => key(first) - key(second))))

export const filterBlogPosts = <TPost extends ArchivePost>({
  label,
  locale,
  posts,
  query,
  tag,
}: {
  label: (tag: BlogTag) => string
  locale: SupportedLocale
  posts: readonly TPost[]
  query: string
  tag: BlogTag | undefined
}): TPost[] => {
  const terms = searchTerms({ locale, query })
  const tagged = typeof tag === "string" ? posts.filter(({ tags }) => tags.includes(tag)) : posts

  return tagged.filter((post) => {
    const text = normalizeSearchText({
      locale,
      text: [post.title, post.summary ?? "", ...post.tags, ...post.tags.map((postTag) => label(postTag))].join(" "),
    })

    return terms.every((term) => text.includes(term))
  })
}

export const countBlogTags = (posts: readonly Pick<ArchivePost, "tags">[]): [BlogTag, number][] =>
  BLOG_TAGS.map((tag): [BlogTag, number] => [tag, posts.filter(({ tags }) => tags.includes(tag)).length])
    .filter(([, count]) => count > 0)
    .toSorted(([, first], [, second]) => second - first)
