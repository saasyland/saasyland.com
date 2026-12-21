import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import type { BlogPost } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { BLOG_AUTHOR, BLOG_TAG, COMPARISON_GROUP } from "~/src/data/blog"

import type { ComparedPost } from "~/src/lib/compared-posts"

export interface LandingNotes {
  readonly latest: BlogPostSummary[]
  readonly lead: BlogPostSummary | undefined
}

export const postSummary = ({
  fields = {},
  slug,
}: {
  readonly fields?: Partial<BlogPostSummary>
  readonly slug: string
}): BlogPostSummary => ({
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

export const indexedPost = ({ slug, ...fields }: Partial<BlogPost> & { readonly slug: string }): BlogPost => ({
  ...postSummary({ slug }),
  author: BLOG_AUTHOR.PIOTR_BOROWIECKI,
  description: undefined,
  metaDescription: undefined,
  metaTitle: undefined,
  path: `${slug}.${I18N.DEFAULT_LOCALE}.mdx`,
  toc: [],
  ...fields,
})

export const noteSummary = ({ slug, title }: { readonly slug: string; readonly title: string }): BlogPostSummary =>
  postSummary({ fields: { summary: "Article summary", tags: [BLOG_TAG.TANSTACK_START], title }, slug })

export const NOTES: readonly BlogPostSummary[] = [
  noteSummary({ slug: "featured", title: "Featured" }),
  noteSummary({ slug: "recent", title: "Recent" }),
  noteSummary({ slug: "older", title: "Older" }),
]

export const landingNotes = (posts: readonly BlogPostSummary[]): LandingNotes => ({ latest: posts.slice(1), lead: posts.at(0) })

export const COMPARED: ComparedPost[] = [
  { group: COMPARISON_GROUP.KITS, title: "ShipFast Alternative", url: "/blog/shipfast" },
  { group: COMPARISON_GROUP.STACK, title: "Vercel vs Cloudflare", url: "/blog/vercel" },
]
