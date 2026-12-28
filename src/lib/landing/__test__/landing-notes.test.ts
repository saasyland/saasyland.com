import { describe, expect, it, vi } from "vite-plus/test"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { indexedPost, postCard, postSummary } from "~/src/routes/__test__/data/blog-notes"

import { loadLandingNotes } from "~/src/lib/landing/landing-notes"

const { loadBlogIndex } = vi.hoisted(() => ({ loadBlogIndex: vi.fn<(locale: I18n["locale"]) => Promise<Fumadocs["blogIndex"]>>() }))

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex }))

const RECENT = ["first", "second", "third", "fourth"]

const [FEATURED] = BLOG.FEATURED_POSTS

const srcSetOf = (slug: string): string => `/_build/${slug}-640-1a2b3c4d.webp 640w`

describe(loadLandingNotes, () => {
  it("leads with the first featured post and its cover's copies, and lists the latest others after it without them", async () => {
    loadBlogIndex.mockResolvedValue(
      [...RECENT.slice(0, 1), FEATURED, ...RECENT.slice(1)].map((slug) => indexedPost({ imageSrcSet: srcSetOf(slug), slug })),
    )

    await expect(loadLandingNotes(I18N.DEFAULT_LOCALE)).resolves.toStrictEqual({
      latest: RECENT.slice(0, BLOG.HIGHLIGHTS.LATEST).map((slug) => postSummary({ slug })),
      lead: postCard({ fields: { imageSrcSet: srcSetOf(FEATURED) }, slug: FEATURED }),
    })
    expect(loadBlogIndex).toHaveBeenCalledWith(I18N.DEFAULT_LOCALE)
  })

  it("has no lead when the blog has no post", async () => {
    loadBlogIndex.mockResolvedValue([])

    await expect(loadLandingNotes(I18N.DEFAULT_LOCALE)).resolves.toStrictEqual({ latest: [], lead: undefined })
  })
})
