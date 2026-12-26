import { expect, it, vi } from "vite-plus/test"

import type { BlogIndex } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { indexedPost, postCard, postSummary } from "~/src/routes/__test__/fixtures/blog-notes"

import { BLOG_HIGHLIGHTS, FEATURED_BLOG_POSTS } from "~/src/data/blog"

import { loadLandingNotes } from "~/src/lib/landing/landing-notes"

const { loadBlogIndex } = vi.hoisted(() => ({ loadBlogIndex: vi.fn<(locale: SupportedLocale) => Promise<BlogIndex>>() }))

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex }))

const RECENT = ["first", "second", "third", "fourth"]

const [FEATURED] = FEATURED_BLOG_POSTS

const srcSetOf = (slug: string): string => `/_build/${slug}-640-1a2b3c4d.webp 640w`

it("leads with the first featured post and its cover's copies, and lists the latest others after it without them", async () => {
  loadBlogIndex.mockResolvedValue(
    [...RECENT.slice(0, 1), FEATURED, ...RECENT.slice(1)].map((slug) => indexedPost({ imageSrcSet: srcSetOf(slug), slug })),
  )

  await expect(loadLandingNotes(I18N.DEFAULT_LOCALE)).resolves.toStrictEqual({
    latest: RECENT.slice(0, BLOG_HIGHLIGHTS.LATEST).map((slug) => postSummary({ slug })),
    lead: postCard({ fields: { imageSrcSet: srcSetOf(FEATURED) }, slug: FEATURED }),
  })
  expect(loadBlogIndex).toHaveBeenCalledWith(I18N.DEFAULT_LOCALE)
})

it("has no lead when the blog has no post", async () => {
  loadBlogIndex.mockResolvedValue([])

  await expect(loadLandingNotes(I18N.DEFAULT_LOCALE)).resolves.toStrictEqual({ latest: [], lead: undefined })
})
