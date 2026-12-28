import { describe, expect, it, vi } from "vite-plus/test"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { indexedPost } from "~/src/routes/__test__/data/blog-notes"

import { loadComparedPosts } from "~/src/lib/blog/compared-posts"

const { loadBlogIndex } = vi.hoisted(() => ({ loadBlogIndex: vi.fn<(locale: I18n["locale"]) => Promise<Fumadocs["blogIndex"]>>() }))

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex }))

describe(loadComparedPosts, () => {
  it("lists every comparison post under its group, by its search title, in the page's locale", async () => {
    loadBlogIndex.mockResolvedValue([
      indexedPost({
        metaTitle: "ShipFast Alternative",
        slug: "shipfast",
        tags: [BLOG.TAG.COMPARISON, BLOG.TAG.BOILERPLATE],
        title: "ShipFast alternative for founders",
      }),
      indexedPost({ slug: "vercel", tags: [BLOG.TAG.COMPARISON, BLOG.TAG.STACK], title: "Vercel vs Cloudflare" }),
      indexedPost({ slug: "guardrails", tags: [BLOG.TAG.AI_AGENTS], title: "Guardrails" }),
    ])

    await expect(loadComparedPosts(I18N.DEFAULT_LOCALE)).resolves.toStrictEqual([
      { group: BLOG.COMPARISON_GROUP.KITS, title: "ShipFast Alternative", url: "/blog/shipfast" },
      { group: BLOG.COMPARISON_GROUP.STACK, title: "Vercel vs Cloudflare", url: "/blog/vercel" },
    ])
    expect(loadBlogIndex).toHaveBeenCalledWith(I18N.DEFAULT_LOCALE)
  })
})
