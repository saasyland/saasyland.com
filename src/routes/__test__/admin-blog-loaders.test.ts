import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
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

  it("lets an editor read the published posts at /admin/blog", async () => {
    vi.spyOn(blogPostsQuery, "queryFn")
    const router = await loadAsAdmin("/admin/blog", createAuthSessionFixture({ role: ROLE_CODES.EDITOR }))

    expect(router.state.matches.at(-1)?.status).toBe("success")
    expect(blogPostsQuery.queryFn).toHaveBeenCalledOnce()
  })
})
