import { expect, it, vi } from "vite-plus/test"

import type { BlogIndex } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { indexedPost } from "~/src/routes/__test__/fixtures/blog-notes"

import { BLOG_TAG, COMPARISON_GROUP } from "~/src/data/blog"

import { loadComparedPosts } from "~/src/lib/blog/compared-posts"

const { loadBlogIndex } = vi.hoisted(() => ({ loadBlogIndex: vi.fn<(locale: SupportedLocale) => Promise<BlogIndex>>() }))

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex }))

it("lists every comparison post under its group, by its search title, in the page's locale", async () => {
  loadBlogIndex.mockResolvedValue([
    indexedPost({
      metaTitle: "ShipFast Alternative",
      slug: "shipfast",
      tags: [BLOG_TAG.COMPARISON, BLOG_TAG.BOILERPLATE],
      title: "ShipFast alternative for founders",
    }),
    indexedPost({ slug: "vercel", tags: [BLOG_TAG.COMPARISON, BLOG_TAG.STACK], title: "Vercel vs Cloudflare" }),
    indexedPost({ slug: "guardrails", tags: [BLOG_TAG.AI_AGENTS], title: "Guardrails" }),
  ])

  await expect(loadComparedPosts(I18N.DEFAULT_LOCALE)).resolves.toStrictEqual([
    { group: COMPARISON_GROUP.KITS, title: "ShipFast Alternative", url: "/blog/shipfast" },
    { group: COMPARISON_GROUP.STACK, title: "Vercel vs Cloudflare", url: "/blog/vercel" },
  ])
  expect(loadBlogIndex).toHaveBeenCalledWith(I18N.DEFAULT_LOCALE)
})
