import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import type { BlogIndex } from "~/src/integrations/fumadocs/fumadocs.indexes"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"

import { expectLocalizedAdminPage, expectPrefetched, loadAsAdmin } from "~/src/routes/__test__/fixtures/admin-router"

import { blogPostsQuery } from "~/src/lib/blog/blog-posts"
import { postEditorQuery } from "~/src/lib/blog/post-editor"
import { installGitHubAppSecrets, removeGitHubAppSecrets } from "~/src/lib/testing/lib/github-app"

const { loadBlogIndex } = vi.hoisted(() => ({
  loadBlogIndex: vi.fn<(locale: SupportedLocale) => Promise<BlogIndex>>(() => Promise.resolve([])),
}))

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex }))

afterEach(() => {
  removeGitHubAppSecrets()
  vi.restoreAllMocks()
})

describe("admin blog route loaders", () => {
  it("loads localized metadata for an authorized administrator at /admin/blog", async () => {
    expectLocalizedAdminPage(await loadAsAdmin({ path: "/admin/blog" }))
  })

  it("reads the published posts from the blog indexes before /admin/blog renders", async () => {
    vi.spyOn(blogPostsQuery, "queryFn")
    const router = await loadAsAdmin({ path: "/admin/blog" })

    expectPrefetched({ data: [], query: blogPostsQuery, router })
  })

  it("lets an editor read the published posts at /admin/blog", async () => {
    vi.spyOn(blogPostsQuery, "queryFn")
    const router = await loadAsAdmin({ path: "/admin/blog", session: createAuthSessionFixture({ role: ROLE_CODES.EDITOR }) })

    expect(router.state.matches.at(-1)?.status).toBe("success")
    expect(blogPostsQuery.queryFn).toHaveBeenCalledOnce()
  })
})

describe("admin blog editor route loader", () => {
  it("reads the post from GitHub before /admin/blog/$slug renders, and names the page after the post's address", async () => {
    installGitHubAppSecrets()
    vi.spyOn(postEditorQuery({ slug: "notes" }), "queryFn")
    const router = await loadAsAdmin({ path: "/admin/blog/notes" })

    expect(router.state.matches.at(-1)?.status).toBe("success")
    expect(router.state.matches.at(-1)?.loaderData).toStrictEqual({ locale: "en-US", pathname: "/admin/blog/notes", title: "notes" })
    expect(router.options.context.queryClient.getQueryData(postEditorQuery({ slug: "notes" }).queryKey)).toStrictEqual({
      files: {},
      head: undefined,
      outcome: READ_OUTCOME.READY,
      published: {},
      pullRequest: undefined,
    })
  })
})
