import { expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { noteSummary } from "~/src/routes/__test__/fixtures/blog-notes"

import { BLOG_HIGHLIGHTS, FEATURED_BLOG_POSTS } from "~/src/data/blog"

import { loadLandingNotes } from "~/src/lib/landing-notes"

const { loadBlogIndex } = vi.hoisted(() => ({ loadBlogIndex: vi.fn() }))

vi.mock("virtual:content-indexes", () => ({ loadBlogIndex }))

const RECENT = ["first", "second", "third", "fourth"].map((slug) => noteSummary({ slug, title: slug }))

const FEATURED = noteSummary({ slug: FEATURED_BLOG_POSTS[0], title: "Featured" })

it("leads with the first featured post and lists the latest others after it", async () => {
  loadBlogIndex.mockResolvedValue([...RECENT.slice(0, 1), FEATURED, ...RECENT.slice(1)])

  await expect(loadLandingNotes(I18N.DEFAULT_LOCALE)).resolves.toStrictEqual({
    latest: RECENT.slice(0, BLOG_HIGHLIGHTS.LATEST),
    lead: FEATURED,
  })
  expect(loadBlogIndex).toHaveBeenCalledWith(I18N.DEFAULT_LOCALE)
})

it("has no lead when the blog has no post", async () => {
  loadBlogIndex.mockResolvedValue([])

  await expect(loadLandingNotes(I18N.DEFAULT_LOCALE)).resolves.toStrictEqual({ latest: [], lead: undefined })
})
