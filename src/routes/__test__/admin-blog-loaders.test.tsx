import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"

import { blogPostsQuery } from "~/src/lib/blog/blog-posts"
import { postEditorQuery } from "~/src/lib/blog/post-editor"
import { buildTitle } from "~/src/lib/seo/seo"
import { installGitHubAppSecrets, removeGitHubAppSecrets } from "~/src/lib/testing/lib/github-app"
import { leafMatch, openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: () => Promise.resolve([]) }))

afterEach(removeGitHubAppSecrets)

describe("admin blog loaders", () => {
  it.each([AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR])("reads the published posts from the blog indexes for the role %s", async (role) => {
    const router = await openPage({ account: { role }, path: ROUTES.ADMIN.BLOG.INDEX })

    expect(router.options.context.queryClient.getQueryData(blogPostsQuery.queryKey)).toStrictEqual([])
  })

  it("reads the post from GitHub before its editor renders, and names the page after the post's address", async () => {
    installGitHubAppSecrets()

    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: `${ROUTES.ADMIN.BLOG.INDEX}/notes` })

    expect(leafMatch(router).meta).toContainEqual({ title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: "notes" }) })
    expect(router.options.context.queryClient.getQueryData(postEditorQuery({ slug: "notes" }).queryKey)).toStrictEqual({
      files: {},
      head: undefined,
      outcome: READ_OUTCOME.READY,
      published: {},
      pullRequest: undefined,
    })
  })
})
