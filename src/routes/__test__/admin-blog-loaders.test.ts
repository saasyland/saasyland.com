import { afterEach, describe, it, vi } from "vite-plus/test"

import type { BlogIndex } from "~/src/integrations/fumadocs/fumadocs.indexes"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { expectLocalizedAdminPage, expectPrefetched, loadAsAdmin } from "~/src/routes/__test__/fixtures/admin-router"

import { blogPostsQuery } from "~/src/lib/blog-posts"

const { loadBlogIndex } = vi.hoisted(() => ({
  loadBlogIndex: vi.fn<(locale: SupportedLocale) => Promise<BlogIndex>>(() => Promise.resolve([])),
}))

vi.mock("virtual:content-indexes", () => ({ loadBlogIndex }))

afterEach(() => vi.restoreAllMocks())

describe("admin blog route loaders", () => {
  it("loads localized metadata for an authorized administrator at /admin/blog", async () => {
    expectLocalizedAdminPage(await loadAsAdmin("/admin/blog"))
  })

  it("reads the published posts from the blog indexes before /admin/blog renders", async () => {
    vi.spyOn(blogPostsQuery, "queryFn")
    const router = await loadAsAdmin("/admin/blog")

    expectPrefetched(router, blogPostsQuery, [])
  })
})
