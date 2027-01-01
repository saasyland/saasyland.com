import { screen, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { GITHUB } from "~/src/integrations/github/github.constants"
import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import type { Blog } from "~/src/modules/_core/types/blog"

import { publishPostMutation, savePostDraftMutation } from "~/src/lib/blog/post-editor"
import { fill } from "~/src/lib/testing/lib/fill"

import { POST_HEAD, POST_SLUG, renderPostEditor } from "~/src/presentation/components/custom/admin/blog/__test__/fixtures/post-editor"

import locales from "~/messages/en-US/locales.json"
import labels from "~/messages/en-US/pages.admin.blog.json"
import { APP_GITHUB_URL } from "~/src/presentation/branding"

vi.mock(import("~/src/presentation/components/custom/admin/blog/post-body-editor"), () => ({
  PostBodyEditor: () => <div />,
}))

const { editor } = labels

const PULL_REQUEST = {
  checks: { failed: [{ name: "e2e", url: `${APP_GITHUB_URL}/runs/e2e` }], passed: 3, pending: 2 },
  head: POST_HEAD,
  isMerged: false,
  number: 7,
  state: GITHUB.PULL_REQUEST.STATE.OPEN,
  url: `${APP_GITHUB_URL}/pull/7`,
}

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("publishing from the post editor", () => {
  it("publishes the saved draft and reports every outcome", async () => {
    vi.spyOn(publishPostMutation, "mutationFn")
      .mockResolvedValueOnce({ outcome: GITHUB.POST_PUBLISH.PUBLISHED, pullRequest: PULL_REQUEST })
      .mockResolvedValueOnce({
        locales: [I18N.SUPPORTED_LOCALE.DE_DE, I18N.SUPPORTED_LOCALE.PL_PL],
        outcome: GITHUB.POST_PUBLISH.INCOMPLETE,
      })
      .mockResolvedValueOnce({ outcome: GITHUB.POST_PUBLISH.CONFLICT })
      .mockResolvedValueOnce({ outcome: GITHUB.POST_PUBLISH.UNCONFIGURED })
    const { user } = await renderPostEditor()
    const button = screen.getByRole("button", { name: editor.publish })

    await user.click(button)
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(formattedText({ message: editor.published, values: { number: 7 } }))
    })

    expect(publishPostMutation.mutationFn).toHaveBeenCalledWith({ head: POST_HEAD, slug: POST_SLUG }, expect.anything())

    await user.click(button)
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        formattedText({
          message: editor.incomplete,
          values: { languages: `${locales[I18N.SUPPORTED_LOCALE.DE_DE]} and ${locales[I18N.SUPPORTED_LOCALE.PL_PL]}` },
        }),
      )
    })
    await user.click(button)
    await user.click(button)
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(editor.unconfigured.title)
    })

    expect(toast.error).toHaveBeenCalledWith(editor.conflict)
  })

  it("keeps publishing off while the form has unsaved changes", async () => {
    const { user } = await renderPostEditor()

    await fill({ field: screen.getByRole("textbox", { name: editor.fields.title }), text: " again", user })

    expect(screen.getByRole("button", { name: editor.publish })).toBeDisabled()
  })

  it("reports an error from the server for saving and publishing", async () => {
    vi.spyOn(savePostDraftMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.INTERNAL_ERROR.code))
    vi.spyOn(publishPostMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.INTERNAL_ERROR.code))
    const { user } = await renderPostEditor()

    await user.click(screen.getByRole("button", { name: editor.publish }))
    await fill({ field: screen.getByRole("textbox", { name: editor.fields.metaTitle }), text: "Search title", user })
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledTimes(2)
    })
  })
})

describe("the publishing timeline", () => {
  it("shows the draft, the pull request, its checks and the merge while polling", async () => {
    await renderPostEditor({ status: Promise.resolve({ pullRequest: PULL_REQUEST }) })

    expect(screen.getByText(editor.status.draftSaved)).toBeVisible()
    expect(screen.getByRole("link", { name: editor.status.openBranch })).toHaveAttribute("href", `${APP_GITHUB_URL}/tree/blog/${POST_SLUG}`)
    expect(screen.getByText(formattedText({ message: editor.status.pullRequestOpen, values: { number: 7 } }))).toBeVisible()
    expect(screen.getByRole("link", { name: editor.status.openPullRequest })).toHaveAttribute("href", `${APP_GITHUB_URL}/pull/7`)
    expect(screen.getByText(matchableText({ message: editor.status.checksFailed, values: { failed: 1 } }))).toBeVisible()
    expect(screen.getByRole("link", { name: "e2e" })).toHaveAttribute("href", `${APP_GITHUB_URL}/runs/e2e`)
    expect(screen.getByText(matchableText({ message: editor.status.checksPending, values: { pending: 2 } }))).toBeVisible()
    expect(screen.getByText(matchableText({ message: editor.status.checksPassed, values: { passed: 3 } }))).toBeVisible()
    expect(screen.getByText(editor.status.notMerged)).toBeVisible()
  })

  it("says when the pull request is merged, or closed without merging, and when checks are still running or all passed", async () => {
    const pullRequest = { ...PULL_REQUEST, checks: { failed: [], passed: 0, pending: 1 } }
    await renderPostEditor({ status: Promise.resolve({ pullRequest: { ...pullRequest, isMerged: true } }) })

    expect(screen.getByText(editor.status.merged)).toBeVisible()
  })

  it("shows a closed pull request and checks that all passed", async () => {
    await renderPostEditor({
      status: Promise.resolve({
        pullRequest: { ...PULL_REQUEST, checks: { failed: [], passed: 2, pending: 0 }, state: GITHUB.PULL_REQUEST.STATE.CLOSED },
      }),
    })

    expect(screen.getByText(formattedText({ message: editor.status.pullRequestClosed, values: { number: 7 } }))).toBeVisible()
  })

  it("says it is reading the pull request until GitHub answers", async () => {
    await renderPostEditor({ status: Promise.withResolvers<Blog["publishStatus"]>().promise })

    expect(screen.getByText(editor.status.loading)).toBeVisible()
  })
})
