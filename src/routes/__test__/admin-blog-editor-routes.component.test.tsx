import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { Blog } from "~/src/modules/_core/types/blog"

import { postEditorQuery, publishStatusQuery } from "~/src/lib/blog/post-editor"
import { renderPage } from "~/src/lib/testing/render/page"

import labels from "~/messages/en-US/pages.admin.blog.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/presentation/components/custom/admin/blog/post-body-editor"), () => ({
  PostBodyEditor: () => <div />,
}))

const SLUG = "notes"

const renderPostEditor = (data: Blog["postEditor"]) =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: `${ROUTES.ADMIN.BLOG.INDEX}/${SLUG}`,

    seed: (queryClient) => {
      queryClient.setQueryData(postEditorQuery({ slug: SLUG }).queryKey, data)
      queryClient.setQueryData(publishStatusQuery({ slug: SLUG }).queryKey, {})
    },
  })

describe("admin blog editor", () => {
  it("explains that the GitHub App is missing and links its setup guide instead of showing the editor", async () => {
    await renderPostEditor({ outcome: READ_OUTCOME.UNCONFIGURED })

    await expect(screen.findByRole("heading", { level: 1, name: SLUG })).resolves.toBeVisible()
    expect(screen.getByText(labels.editor.unconfigured.title)).toBeVisible()
    expect(screen.getByRole("link", { name: labels.editor.unconfigured.docs })).toHaveAttribute("href", ROUTES.DOCS.INTEGRATIONS.GITHUB_APP)
    expect(screen.queryByRole("button", { name: labels.editor.save })).toBeNull()
  })

  it("opens the post in the editor once the GitHub App is configured", async () => {
    await renderPostEditor({ files: {}, head: undefined, outcome: READ_OUTCOME.READY, published: {}, pullRequest: undefined })

    await expect(screen.findByRole("heading", { level: 1, name: labels.editor.newTitle })).resolves.toBeVisible()
    expect(screen.getByRole("button", { name: labels.editor.save })).toBeVisible()
  })
})
