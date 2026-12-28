import type { QueryClient } from "@tanstack/react-query"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { seedStarCount } from "~/src/integrations/github/__test__/fixtures/star-count"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"
import type { Blog } from "~/src/modules/_core/types/blog"

import { comparedPostsQuery } from "~/src/lib/blog/compared-posts"
import { landingNotesQuery } from "~/src/lib/landing/landing-notes"

export const postSummary = ({
  fields = {},
  slug,
}: {
  readonly fields?: Partial<Fumadocs["blogPostSummary"]>
  readonly slug: string
}): Fumadocs["blogPostSummary"] => ({
  date: "2026-09-01",
  image: undefined,
  imageAlt: "",
  readingTimeMinutes: 5,
  summary: `${slug} summary`,
  tags: [],
  title: slug,
  updated: undefined,
  url: `/blog/${slug}`,
  ...fields,
})

export const postCard = ({
  fields: { imageSrcSet = "", ...fields } = {},
  slug,
}: {
  readonly fields?: Partial<Fumadocs["blogPostCard"]>
  readonly slug: string
}): Fumadocs["blogPostCard"] => ({ ...postSummary({ fields, slug }), imageSrcSet })

export const indexedPost = ({ slug, ...fields }: Partial<Fumadocs["blogPost"]> & { readonly slug: string }): Fumadocs["blogPost"] => ({
  ...postSummary({ slug }),
  author: BLOG.AUTHOR.PIOTR_BOROWIECKI,
  description: undefined,
  imageSrcSet: "",
  metaDescription: undefined,
  metaTitle: undefined,
  path: `${slug}.${I18N.DEFAULT_LOCALE}.mdx`,
  toc: [],
  ...fields,
})

export const ARCHIVE = [
  indexedPost({
    date: "2026-11-20",
    readingTimeMinutes: 13,
    slug: "better-auth-vs-clerk",
    summary: "Who owns the user table",
    tags: [BLOG.TAG.AUTH, BLOG.TAG.SAAS],
  }),
  indexedPost({ date: "2026-11-17", readingTimeMinutes: 9, slug: "polar-vs-stripe", tags: [BLOG.TAG.PAYMENTS], updated: "2026-11-19" }),
  indexedPost({ date: "2026-08-15", readingTimeMinutes: 22, slug: "release-notes", tags: [BLOG.TAG.RELEASE], updated: "2026-11-21" }),
]

export const noteCard = ({ slug, title }: { readonly slug: string; readonly title: string }): Fumadocs["blogPostCard"] =>
  postCard({ fields: { summary: "Article summary", tags: [BLOG.TAG.TANSTACK_START], title }, slug })

export const NOTES: readonly Fumadocs["blogPostCard"][] = [
  noteCard({ slug: "featured", title: "Featured" }),
  noteCard({ slug: "recent", title: "Recent" }),
  noteCard({ slug: "older", title: "Older" }),
]

export const landingNotes = (posts: readonly Fumadocs["blogPostCard"][]): Blog["landingNotes"] => ({
  latest: posts.slice(1),
  lead: posts.at(0),
})

const COMPARED: Blog["comparedPost"][] = [
  { group: BLOG.COMPARISON_GROUP.KITS, title: "ShipFast Alternative", url: "/blog/shipfast" },
  { group: BLOG.COMPARISON_GROUP.STACK, title: "Vercel vs Cloudflare", url: "/blog/vercel" },
]

const seedNotes = (queryClient: QueryClient): void => {
  queryClient.setQueryData(comparedPostsQuery(I18N.DEFAULT_LOCALE).queryKey, COMPARED)
  queryClient.setQueryData(landingNotesQuery(I18N.DEFAULT_LOCALE).queryKey, landingNotes(NOTES))
}

export const seedLanding = (queryClient: QueryClient): void => {
  for (const seed of [seedNotes, seedStarCount]) {
    seed(queryClient)
  }
}
