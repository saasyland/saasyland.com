import { describe, expect, it } from "vite-plus/test"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { BLOG_ARCHIVE, BLOG_SORT, BLOG_TAG, type BlogTag } from "~/src/data/blog"

import {
  blogArchivePage,
  blogArchivePageCount,
  blogArchivePath,
  blogArchiveSequence,
  countBlogTags,
  filterBlogPosts,
  normalizeSearchText,
  searchTerms,
  sortBlogPosts,
} from "~/src/lib/blog/blog-archive"

import { ROUTES } from "~/src/routes"

const post = ({ fields = {}, title }: { readonly fields?: Partial<BlogPostSummary>; readonly title: string }): BlogPostSummary => ({
  date: "2026-08-15",
  image: undefined,
  imageAlt: "",
  readingTimeMinutes: 10,
  summary: undefined,
  tags: [],
  title,
  updated: undefined,
  url: `/blog/${title}`,
  ...fields,
})

const LABELS: Record<BlogTag, string> = {
  [BLOG_TAG.AI_AGENTS]: "KI-Agenten",
  [BLOG_TAG.ARCHITECTURE]: "Architektur",
  [BLOG_TAG.AUTH]: "Authentifizierung",
  [BLOG_TAG.BOILERPLATE]: "Boilerplate",
  [BLOG_TAG.COMPARISON]: "Vergleich",
  [BLOG_TAG.NEXTJS]: "Next.js",
  [BLOG_TAG.PAYMENTS]: "Zahlungen",
  [BLOG_TAG.RELEASE]: "Release",
  [BLOG_TAG.SAAS]: "SaaS",
  [BLOG_TAG.SECURITY]: "Sicherheit",
  [BLOG_TAG.STACK]: "Stack",
  [BLOG_TAG.TANSTACK_START]: "TanStack Start",
  [BLOG_TAG.TESTING]: "Tests",
  [BLOG_TAG.TOOLING]: "Werkzeuge",
  [BLOG_TAG.TYPESCRIPT]: "TypeScript",
}

const label = (tag: BlogTag): string => LABELS[tag]

const titles = (posts: readonly BlogPostSummary[]): string[] => posts.map(({ title }) => title)

describe("search text", () => {
  it("drops accents and case, and keeps Japanese voicing marks", () => {
    expect(normalizeSearchText({ locale: "fr-FR", text: "Sécurité ÉLÉMENTAIRE" })).toBe("securite elementaire")
    expect(normalizeSearchText({ locale: "ja-JP", text: "ガイド" })).toBe("ガイド".normalize("NFKD"))
    expect(normalizeSearchText({ locale: "en-US", text: "ＴａｎＳｔａｃｋ" })).toBe("tanstack")
  })

  it("splits a query into its words", () => {
    expect(searchTerms({ locale: "en-US", query: "  Better   Auth " })).toStrictEqual(["better", "auth"])
    expect(searchTerms({ locale: "en-US", query: "   " })).toStrictEqual([])
  })
})

describe("filtering posts", () => {
  const POSTS = [
    post({ fields: { summary: "Who owns the user table", tags: [BLOG_TAG.AUTH] }, title: "Better Auth vs Clerk" }),
    post({ fields: { summary: "Merchant of record", tags: [BLOG_TAG.PAYMENTS, BLOG_TAG.SAAS] }, title: "Polar vs Stripe" }),
    post({ fields: { tags: [BLOG_TAG.SECURITY] }, title: "Sicherheit ohne Nonces" }),
  ]

  it("keeps every post for an empty query and no topic", () => {
    expect(titles(filterBlogPosts({ label, locale: "de-DE", posts: POSTS, query: "", tag: undefined }))).toStrictEqual(titles(POSTS))
  })

  it("matches every word of the query against the title, the summary and the topics in both forms", () => {
    expect(titles(filterBlogPosts({ label, locale: "de-DE", posts: POSTS, query: "user CLERK", tag: undefined }))).toStrictEqual([
      "Better Auth vs Clerk",
    ])
    expect(titles(filterBlogPosts({ label, locale: "de-DE", posts: POSTS, query: "zahlungen", tag: undefined }))).toStrictEqual([
      "Polar vs Stripe",
    ])
    expect(titles(filterBlogPosts({ label, locale: "de-DE", posts: POSTS, query: "payments", tag: undefined }))).toStrictEqual([
      "Polar vs Stripe",
    ])
    expect(titles(filterBlogPosts({ label, locale: "de-DE", posts: POSTS, query: "stripe clerk", tag: undefined }))).toStrictEqual([])
  })

  it("keeps only the posts of the chosen topic", () => {
    expect(titles(filterBlogPosts({ label, locale: "de-DE", posts: POSTS, query: "", tag: BLOG_TAG.SAAS }))).toStrictEqual([
      "Polar vs Stripe",
    ])
    expect(titles(filterBlogPosts({ label, locale: "de-DE", posts: POSTS, query: "auth", tag: BLOG_TAG.SAAS }))).toStrictEqual([])
  })
})

describe("sorting posts", () => {
  const POSTS = [
    post({ fields: { date: "2026-01-01", readingTimeMinutes: 30 }, title: "old-long" }),
    post({ fields: { date: "2026-11-01", readingTimeMinutes: 5 }, title: "new-short" }),
    post({ fields: { date: "2026-05-01", readingTimeMinutes: 5, updated: "2026-11-15" }, title: "mid-revised" }),
    post({ fields: { date: "2026-02-01", readingTimeMinutes: 12, updated: "2026-11-15" }, title: "old-revised-same-day" }),
  ]

  it("puts the newest publication first", () => {
    expect(titles(sortBlogPosts({ posts: POSTS, sort: BLOG_SORT.NEWEST }))).toStrictEqual([
      "new-short",
      "mid-revised",
      "old-revised-same-day",
      "old-long",
    ])
  })

  it("puts the latest change first, the newer publication first among equals", () => {
    expect(titles(sortBlogPosts({ posts: POSTS, sort: BLOG_SORT.UPDATED }))).toStrictEqual([
      "mid-revised",
      "old-revised-same-day",
      "new-short",
      "old-long",
    ])
  })

  it("puts the shortest read first, the newer publication first among equals", () => {
    expect(titles(sortBlogPosts({ posts: POSTS, sort: BLOG_SORT.READING_TIME }))).toStrictEqual([
      "new-short",
      "mid-revised",
      "old-revised-same-day",
      "old-long",
    ])
  })

  it("leaves the input in place", () => {
    sortBlogPosts({ posts: POSTS, sort: BLOG_SORT.READING_TIME })

    expect(titles(POSTS)).toStrictEqual(["old-long", "new-short", "mid-revised", "old-revised-same-day"])
  })
})

describe("topic counts", () => {
  it("counts the posts of each topic, the largest first and topics of the same size in the order of BLOG_TAGS, leaving out topics without posts", () => {
    const posts = [
      post({ fields: { tags: [BLOG_TAG.TESTING, BLOG_TAG.AUTH] }, title: "a" }),
      post({ fields: { tags: [BLOG_TAG.TESTING] }, title: "b" }),
      post({ fields: { tags: [BLOG_TAG.PAYMENTS] }, title: "c" }),
    ]

    expect(countBlogTags(posts)).toStrictEqual([
      [BLOG_TAG.TESTING, 2],
      [BLOG_TAG.AUTH, 1],
      [BLOG_TAG.PAYMENTS, 1],
    ])
  })
})

describe("blog archive pages", () => {
  it("counts at least one page, and one more for every started page of posts", () => {
    expect(blogArchivePageCount(0)).toBe(BLOG_ARCHIVE.FIRST_PAGE)
    expect(blogArchivePageCount(BLOG_ARCHIVE.PAGE_SIZE)).toBe(1)
    expect(blogArchivePageCount(BLOG_ARCHIVE.PAGE_SIZE + 1)).toBe(2)
  })

  it("puts the first page at the blog itself and every other page under its number", () => {
    expect(blogArchivePath(BLOG_ARCHIVE.FIRST_PAGE)).toBe(ROUTES.BLOG.INDEX)
    expect(blogArchivePath(3)).toBe(`${ROUTES.BLOG.INDEX}/${BLOG_ARCHIVE.PAGE_SEGMENT}/3`)
  })

  it("slices the posts of one page", () => {
    const posts = Array.from({ length: BLOG_ARCHIVE.PAGE_SIZE + 2 }, (_, index) => index)

    expect(blogArchivePage({ page: 1, posts })).toHaveLength(BLOG_ARCHIVE.PAGE_SIZE)
    expect(blogArchivePage({ page: 2, posts })).toStrictEqual([BLOG_ARCHIVE.PAGE_SIZE, BLOG_ARCHIVE.PAGE_SIZE + 1])
  })

  it("names the previous and next pages where they exist", () => {
    expect(blogArchiveSequence({ page: 1, pages: 1 })).toStrictEqual({})
    expect(blogArchiveSequence({ page: 1, pages: 3 })).toStrictEqual({ next: blogArchivePath(2) })
    expect(blogArchiveSequence({ page: 2, pages: 3 })).toStrictEqual({ next: blogArchivePath(3), previous: ROUTES.BLOG.INDEX })
    expect(blogArchiveSequence({ page: 3, pages: 3 })).toStrictEqual({ previous: blogArchivePath(2) })
  })
})
