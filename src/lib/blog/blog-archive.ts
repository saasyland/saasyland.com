import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"
import type { Blog } from "~/src/modules/_core/types/blog"
import type { Seo } from "~/src/modules/_core/types/seo"

import { firstDifference } from "~/src/lib/collections/sort-order"

import { ROUTES } from "~/src/routes"

export const blogAuthorPath = (author: Blog["author"]): string => `${ROUTES.AUTHORS.BASE}/${author}`

export const blogArchivePageCount = (posts: number): number => Math.max(BLOG.ARCHIVE.FIRST_PAGE, Math.ceil(posts / BLOG.ARCHIVE.PAGE_SIZE))

export const blogArchivePath = (page: number): string =>
  page > BLOG.ARCHIVE.FIRST_PAGE ? `${ROUTES.BLOG.INDEX}/${BLOG.ARCHIVE.PAGE_SEGMENT}/${page}` : ROUTES.BLOG.INDEX

export const blogArchivePage = <TPost>({ page, posts }: { readonly page: number; readonly posts: readonly TPost[] }): TPost[] =>
  posts.slice((page - BLOG.ARCHIVE.FIRST_PAGE) * BLOG.ARCHIVE.PAGE_SIZE, page * BLOG.ARCHIVE.PAGE_SIZE)

export const blogArchiveSequence = ({ page, pages }: { page: number; pages: number }): Seo["pageSequence"] => ({
  ...(page < pages && { next: blogArchivePath(page + 1) }),
  ...(page > BLOG.ARCHIVE.FIRST_PAGE && { previous: blogArchivePath(page - 1) }),
})

type ArchivePost = Pick<Fumadocs["blogPostSummary"], "date" | "readingTimeMinutes" | "summary" | "tags" | "title" | "updated">

type SortKey = (post: ArchivePost) => number

const LATIN_DIACRITICS = /[̀-ͯ]/gu
const WHITESPACE = /\s+/u

const time = (date: string): number => new Date(date).getTime()

const newest: SortKey = (post) => -time(post.date)

const lastChange: SortKey = (post) => -time(post.updated ?? post.date)

const readingTime: SortKey = (post) => post.readingTimeMinutes

const SORT_KEYS: Record<Blog["sort"], readonly SortKey[]> = {
  [BLOG.SORT.NEWEST]: [newest],
  [BLOG.SORT.READING_TIME]: [readingTime, newest],
  [BLOG.SORT.UPDATED]: [lastChange, newest],
}

export const normalizeSearchText = ({ locale, text }: { locale: I18n["locale"]; text: string }): string =>
  text.normalize("NFKD").replaceAll(LATIN_DIACRITICS, "").toLocaleLowerCase(locale)

export const searchTerms = ({ locale, query }: { locale: I18n["locale"]; query: string }): string[] =>
  normalizeSearchText({ locale, text: query }).split(WHITESPACE).filter(Boolean)

export const sortBlogPosts = <TPost extends ArchivePost>({
  posts,
  sort,
}: {
  readonly posts: readonly TPost[]
  readonly sort: Blog["sort"]
}): TPost[] => posts.toSorted((first, second) => firstDifference(...SORT_KEYS[sort].map((key) => key(first) - key(second))))

export const filterBlogPosts = <TPost extends ArchivePost>({
  label,
  locale,
  posts,
  query,
  tag,
}: {
  label: (tag: Blog["tag"]) => string
  locale: I18n["locale"]
  posts: readonly TPost[]
  query: string
  tag: Blog["tag"] | undefined
}): TPost[] => {
  const terms = searchTerms({ locale, query })
  const tagged = tag ? posts.filter(({ tags }) => tags.includes(tag)) : posts

  return tagged.filter((post) => {
    const text = normalizeSearchText({
      locale,
      text: [post.title, post.summary ?? "", ...post.tags, ...post.tags.map((postTag) => label(postTag))].join(" "),
    })

    return terms.every((term) => text.includes(term))
  })
}

export const countBlogTags = (posts: readonly Pick<ArchivePost, "tags">[]): [Blog["tag"], number][] =>
  BLOG.TAGS.map((tag): [Blog["tag"], number] => [tag, posts.filter(({ tags }) => tags.includes(tag)).length])
    .filter(([, count]) => count > 0)
    .toSorted(([, first], [, second]) => second - first)
