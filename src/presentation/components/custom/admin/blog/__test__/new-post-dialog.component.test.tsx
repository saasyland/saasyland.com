import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"

import { blogPostsQuery } from "~/src/lib/blog/blog-posts"
import { postEditorQuery } from "~/src/lib/blog/post-editor"
import { fill } from "~/src/lib/testing/lib/fill"
import { renderPage } from "~/src/lib/testing/render/page"

import labels from "~/messages/en-US/pages.admin.blog.json"
import { ROUTES } from "~/src/routes"

const { newPost } = labels
const SLUG = "editor-notes"

const renderBlog = () =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: ROUTES.ADMIN.BLOG.INDEX,

    seed: (queryClient) => {
      queryClient.setQueryData(blogPostsQuery.queryKey, [])
      queryClient.setQueryData(postEditorQuery({ slug: SLUG }).queryKey, { outcome: READ_OUTCOME.UNCONFIGURED })
    },
  })

describe("the new post dialog", () => {
  it("closes without opening an editor when cancelled", async () => {
    const { router, user } = await renderBlog()

    await user.click(screen.getByRole("button", { name: newPost.open }))
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: newPost.cancel }))

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    expect(router.state.location.pathname).toBe(ROUTES.ADMIN.BLOG.INDEX)
  })

  it("checks the address and opens the editor for it", async () => {
    const { router, user } = await renderBlog()

    await user.click(screen.getByRole("button", { name: newPost.open }))
    const dialog = within(await screen.findByRole("dialog", { name: newPost.title }))
    const address = dialog.getByRole("textbox", { name: newPost.slug })
    await fill({ field: address, text: "Not A Slug", user })
    await user.click(dialog.getByRole("button", { name: newPost.create }))

    await expect(dialog.findByText(labels.editor.validation.slugInvalid)).resolves.toBeVisible()

    await user.clear(address)
    await fill({ field: address, text: SLUG, user })
    await user.click(dialog.getByRole("button", { name: newPost.create }))

    await expect(screen.findByRole("heading", { level: 1, name: SLUG })).resolves.toBeVisible()
    expect(router.state.location.pathname).toBe("/admin/blog/editor-notes")
  })
})
