import { describe, expect, it } from "vite-plus/test"

import {
  blogHighlights,
  blogNotes,
  featuredBlogPosts,
  relatedBlogPosts,
  toBlogPostCard,
  toBlogPostLink,
  toBlogPostSummary,
} from "~/src/integrations/fumadocs/fumadocs.blog"
import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { ROUTES } from "~/src/routes"

const POST: Fumadocs["blogPost"] = {
  author: BLOG.AUTHOR.PIOTR_BOROWIECKI,
  date: "2026-09-01",
  description: undefined,
  image: "/images/blog/release.webp",
  imageAlt: "A release diagram",
  imageSrcSet: "/_build/release-480-1a2b3c4d.webp 480w, /_build/release-1584-5e6f7a8b.webp 1584w",
  metaDescription: undefined,
  metaTitle: undefined,
  path: "release.pl-PL.mdx",
  readingTimeMinutes: 7,
  summary: "Summary",
  tags: [BLOG.TAG.RELEASE],
  title: "Coverage gate of {coverageThreshold, number}%",
  toc: [],
  updated: "2026-10-01",
  url: "/blog/release",
}

const [FIRST_FEATURED, SECOND_FEATURED] = BLOG.FEATURED_POSTS

describe("blog post summary", () => {
  it("formats the title with the repository's values and localizes the url", () => {
    expect(toBlogPostSummary({ locale: I18N.SUPPORTED_LOCALE.PL_PL, post: POST })).toStrictEqual({
      date: "2026-09-01",
      image: "/images/blog/release.webp",
      imageAlt: "A release diagram",
      readingTimeMinutes: 7,
      summary: "Summary",
      tags: [BLOG.TAG.RELEASE],
      title: `Coverage gate of ${REPOSITORY_FACTS.coverageThreshold}%`,
      updated: "2026-10-01",
      url: "/pl-PL/blog/release",
    })
  })

  it("adds the copies of the cover to the summary of a post whose card draws it", () => {
    expect(toBlogPostCard({ locale: I18N.SUPPORTED_LOCALE.PL_PL, post: POST })).toStrictEqual({
      ...toBlogPostSummary({ locale: I18N.SUPPORTED_LOCALE.PL_PL, post: POST }),
      imageSrcSet: POST.imageSrcSet,
    })
  })

  it("keeps the url of a post in the default locale", () => {
    expect(toBlogPostSummary({ locale: I18N.SUPPORTED_LOCALE.EN_US, post: POST }).url).toBe("/blog/release")
  })

  it("links a post by its formatted title and localized url alone", () => {
    expect(toBlogPostLink({ locale: I18N.SUPPORTED_LOCALE.DE_DE, post: POST })).toStrictEqual({
      title: `Coverage gate of ${REPOSITORY_FACTS.coverageThreshold}%`,
      url: "/de-DE/blog/release",
    })
  })
})

const post = ({ fields = {}, slug }: { readonly fields?: Partial<Fumadocs["blogPost"]>; readonly slug: string }): Fumadocs["blogPost"] => ({
  ...POST,
  title: slug,
  updated: undefined,
  url: `/blog/${slug}`,
  ...fields,
})

describe("related blog posts", () => {
  const CURRENT = post({ fields: { tags: [BLOG.TAG.RELEASE, BLOG.TAG.TOOLING] }, slug: "current" })
  const POSTS = [
    post({ fields: { tags: [BLOG.TAG.TESTING] }, slug: "newest" }),
    CURRENT,
    post({ fields: { tags: [BLOG.TAG.TOOLING] }, slug: "one-shared" }),
    post({ fields: { tags: [BLOG.TAG.RELEASE, BLOG.TAG.TOOLING] }, slug: "both-shared" }),
    post({ fields: { tags: [BLOG.TAG.SAAS] }, slug: "unrelated" }),
    post({ fields: { tags: [BLOG.TAG.RELEASE] }, slug: "oldest-shared" }),
  ]

  it("picks the posts that share the most tags, the newer first among equals, without the post itself", () => {
    expect(relatedBlogPosts({ locale: I18N.SUPPORTED_LOCALE.DE_DE, post: CURRENT, posts: POSTS }).map(({ url }) => url)).toStrictEqual([
      "/de-DE/blog/both-shared",
      "/de-DE/blog/one-shared",
      "/de-DE/blog/oldest-shared",
    ])
  })
})

describe("featured blog posts", () => {
  it("picks the posts BLOG.FEATURED_POSTS names, in its order, and skips a name the locale does not have", () => {
    const posts = [post({ slug: "newest" }), post({ slug: SECOND_FEATURED }), post({ slug: FIRST_FEATURED })]

    expect(featuredBlogPosts(posts).map(({ url }) => url)).toStrictEqual([
      `${ROUTES.BLOG.INDEX}/${FIRST_FEATURED}`,
      `${ROUTES.BLOG.INDEX}/${SECOND_FEATURED}`,
    ])
  })
})

describe("blog highlights", () => {
  it("keeps the featured posts, then the newest others, then the most recently revised of the rest", () => {
    const posts = [
      post({ fields: { date: "2026-11-20" }, slug: "one" }),
      post({ fields: { date: "2026-11-19" }, slug: FIRST_FEATURED }),
      post({ fields: { date: "2026-11-18" }, slug: "two" }),
      post({ fields: { date: "2026-11-17" }, slug: "three" }),
      post({ fields: { date: "2026-11-16" }, slug: "four" }),
      post({ fields: { date: "2026-08-01", updated: "2026-09-01" }, slug: "revised-early" }),
      post({ fields: { date: "2026-08-01", updated: "2026-08-01" }, slug: "unchanged" }),
      post({ fields: { date: "2026-07-01", updated: "2026-11-01" }, slug: "revised-late" }),
      post({ fields: { date: "2026-06-01" }, slug: "never-updated" }),
    ]

    const { featured, latest, updated } = blogHighlights({ locale: I18N.SUPPORTED_LOCALE.EN_US, posts })

    expect(featured.map(({ title }) => title)).toStrictEqual([FIRST_FEATURED])
    expect(latest.map(({ title }) => title)).toStrictEqual(["one", "two", "three"].slice(0, BLOG.HIGHLIGHTS.LATEST))
    expect(updated.map(({ title }) => title)).toStrictEqual(["revised-late", "revised-early"])
  })
})

describe("landing notes", () => {
  it("leads with the first featured post and lists the newest others", () => {
    const posts = [
      post({ slug: "one" }),
      post({ slug: "two" }),
      post({ slug: FIRST_FEATURED }),
      post({ slug: "three" }),
      post({ slug: "four" }),
    ]

    const { latest, lead } = blogNotes(posts)

    expect(lead?.title).toBe(FIRST_FEATURED)
    expect(latest.map(({ title }) => title)).toStrictEqual(["one", "two", "three"].slice(0, BLOG.HIGHLIGHTS.LATEST))
  })

  it("leads with the newest post when none is featured, and with nothing when there is no post", () => {
    expect(blogNotes([post({ slug: "one" }), post({ slug: "two" })]).lead?.title).toBe("one")
    expect(blogNotes([])).toStrictEqual({ latest: [], lead: undefined })
  })
})
