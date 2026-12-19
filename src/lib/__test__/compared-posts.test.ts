import { expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { noteSummary } from "~/src/routes/__test__/fixtures/blog-notes"

import { BLOG_TAG, COMPARISON_GROUP } from "~/src/data/blog"

import { loadComparedPosts } from "~/src/lib/compared-posts"

const { loadBlogIndex } = vi.hoisted(() => ({ loadBlogIndex: vi.fn() }))

vi.mock("virtual:content-indexes", () => ({ loadBlogIndex }))

it("lists every comparison post under its group, by its search title, in the page's locale", async () => {
  loadBlogIndex.mockResolvedValue([
    {
      ...noteSummary({ slug: "shipfast", title: "ShipFast alternative for founders" }),
      metaTitle: "ShipFast Alternative",
      tags: [BLOG_TAG.COMPARISON, BLOG_TAG.BOILERPLATE],
    },
    {
      ...noteSummary({ slug: "vercel", title: "Vercel vs Cloudflare" }),
      metaTitle: undefined,
      tags: [BLOG_TAG.COMPARISON, BLOG_TAG.STACK],
    },
    { ...noteSummary({ slug: "guardrails", title: "Guardrails" }), metaTitle: undefined, tags: [BLOG_TAG.AI_AGENTS] },
  ])

  await expect(loadComparedPosts(I18N.DEFAULT_LOCALE)).resolves.toStrictEqual([
    { group: COMPARISON_GROUP.KITS, title: "ShipFast Alternative", url: "/blog/shipfast" },
    { group: COMPARISON_GROUP.STACK, title: "Vercel vs Cloudflare", url: "/blog/vercel" },
  ])
  expect(loadBlogIndex).toHaveBeenCalledWith(I18N.DEFAULT_LOCALE)
})
