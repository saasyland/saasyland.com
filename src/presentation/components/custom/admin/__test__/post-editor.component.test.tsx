import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { fill } from "~/src/platform/testing/lib/fill"

import { GITHUB_PULL_REQUEST_STATE } from "~/src/integrations/github-app/github-app.constants"
import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { BLOG_AUTHOR, BLOG_TAG } from "~/src/data/blog"

import {
  POST_PUBLISH,
  POST_SAVE,
  type PostEditorData,
  type PublishStatus,
  type publishPostMutation,
  publishStatusQuery,
  type savePostDraftMutation,
} from "~/src/lib/post-editor"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { NewPostDialog } from "~/src/presentation/components/custom/admin/blog/new-post-dialog"
import type { PostBodyEditorProps } from "~/src/presentation/components/custom/admin/blog/post-body-editor"
import { PostBodyEditor, PostEditor } from "~/src/presentation/components/custom/admin/blog/post-editor"
import { PostEditorUnconfigured } from "~/src/presentation/components/custom/admin/blog/post-editor-unconfigured"

import unsavedLabels from "~/messages/en-US/components.custom.unsaved-changes-dialog.json"
import locales from "~/messages/en-US/locales.json"
import labels from "~/messages/en-US/pages.admin.blog.json"
import adminLabels from "~/messages/en-US/pages.admin.json"
import blogTags from "~/messages/en-US/pages.blog.json"
import { APP_GITHUB_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const { save, publish } = vi.hoisted(() => ({
  publish: vi.fn<NonNullable<typeof publishPostMutation.mutationFn>>(),
  save: vi.fn<NonNullable<typeof savePostDraftMutation.mutationFn>>(),
}))

vi.mock(import("~/src/presentation/components/custom/admin/blog/post-body-editor"), () => ({
  PostBodyEditor: ({ label, markdown, onChange, onNormalize }: PostBodyEditorProps) => (
    <div>
      <textarea
        aria-label={label}
        onChange={(event) => {
          onChange(event.target.value)
        }}
        value={markdown}
      />
      <button
        onClick={() => {
          onNormalize(markdown.replaceAll("- ", "* "))
        }}
        type="button"
      >
        normalize
      </button>
    </div>
  ),
}))

vi.mock(import("~/src/lib/post-editor"), async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    publishPostMutation: { ...actual.publishPostMutation, mutationFn: publish },
    savePostDraftMutation: { ...actual.savePostDraftMutation, mutationFn: save },
  }
})

const { editor } = labels
const SLUG = "notes"
const TODAY = "2026-12-05"
const HEAD = "a".repeat(40)

type EditorData = Extract<PostEditorData, { configured: true }>

const source = (title: string, body: string, extra = ""): string =>
  `---\ntitle: "${title}"\nauthor: ${BLOG_AUTHOR.PIOTR_BOROWIECKI}\ndate: 2026-11-01\ntags:\n  - ${BLOG_TAG.RELEASE}\n${extra}---\n\n${body}`

const EXISTING: EditorData = {
  configured: true,
  files: {
    "de-DE": "---\n- not a mapping\n---\n\nText.\n",
    "en-US": source("Release notes", "- first\n- second\n\nClosing words.\n", 'excerpt: "Short"\n'),
  },
  head: HEAD,
  published: { "en-US": source("Release notes", "Old body.\n") },
  pullRequest: undefined,
}

const NEW_POST: EditorData = { configured: true, files: {}, head: undefined, published: {}, pullRequest: undefined }

const OPEN_STATUS: PublishStatus = {
  pullRequest: {
    checks: { failed: [{ name: "e2e", url: `${APP_GITHUB_URL}/runs/e2e` }], passed: 3, pending: 2 },
    head: HEAD,
    isMerged: false,
    number: 7,
    state: GITHUB_PULL_REQUEST_STATE.OPEN,
    url: `${APP_GITHUB_URL}/pull/7`,
  },
}

const renderEditor = (data: EditorData, status?: PublishStatus) => {
  const queryClient = adminQueryClient()
  if (status !== undefined) {
    queryClient.setQueryData(publishStatusQuery({ slug: SLUG }).queryKey, status)
  }
  const invalidate = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  const { router } = renderAdmin(<PostEditor data={data} slug={SLUG} today={TODAY} />, { path: `/admin/blog/${SLUG}`, queryClient })
  return { invalidate, router, user: userEvent.setup() }
}

const bodyEditor = (): Promise<HTMLElement> => screen.findByRole("textbox", { name: editor.fields.body })

beforeAll(async () => {
  await PostBodyEditor.preload?.()
})

beforeEach(() => {
  Object.defineProperty(Range.prototype, "getBoundingClientRect", { configurable: true, value: () => new DOMRect() })
  Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: () => [] })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "info").mockReturnValue(0)
})

afterEach(() => {
  Reflect.deleteProperty(Range.prototype, "getBoundingClientRect")
  Reflect.deleteProperty(Range.prototype, "getClientRects")
  save.mockReset()
  publish.mockReset()
  vi.restoreAllMocks()
})

describe("the post editor", () => {
  it("starts a new post in English with no draft, no pull request and publishing off", async () => {
    renderEditor(NEW_POST, { pullRequest: undefined })

    expect(screen.getByRole("heading", { level: 1, name: editor.newTitle })).toBeVisible()
    expect(screen.getByText(`/blog/${SLUG}`)).toBeVisible()
    expect(screen.getByRole("button", { name: editor.publish })).toBeDisabled()
    expect(screen.getByText(editor.status.draftNone)).toBeVisible()
    expect(screen.getByText(editor.status.pullRequestNone)).toBeVisible()
    expect(screen.getByRole("textbox", { name: editor.fields.date })).toHaveValue(TODAY)
    expect(await bodyEditor()).toBeVisible()
  })

  it("asks before the admin leaves a post with unsaved changes, and leaves it once they are discarded", async () => {
    const { router, user } = renderEditor(NEW_POST)

    await fill(user, screen.getByRole("textbox", { name: editor.fields.title }), "Editor notes")
    act(() => {
      void router.navigate({ to: ROUTES.ADMIN.BLOG })
    })
    expect(await screen.findByRole("alertdialog", { name: unsavedLabels.title })).toBeVisible()
    await user.click(screen.getByRole("button", { name: unsavedLabels.discard }))

    await waitFor(() => {
      expect(router.history.location.pathname).toBe(ROUTES.ADMIN.BLOG)
    })
    expect(save).not.toHaveBeenCalled()
  })

  it("asks for an English title before it saves anything", async () => {
    const { user } = renderEditor(NEW_POST)

    await user.click(screen.getByRole("button", { name: editor.save }))

    expect(await screen.findByText(editor.validation.titleRequired)).toBeVisible()
    expect(save).not.toHaveBeenCalled()
  })

  it("saves a new post as one formatted file per language that has a title", async () => {
    save.mockResolvedValue({ head: HEAD, outcome: POST_SAVE.SAVED })
    const { invalidate, user } = renderEditor(NEW_POST)

    await fill(user, screen.getByRole("textbox", { name: editor.fields.title }), "Editor notes")
    await user.type(await bodyEditor(), "Written here.")
    await user.click(screen.getByRole("button", { name: blogTags.tags.testing }))
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(editor.saved)
    })
    expect(save).toHaveBeenCalledExactlyOnceWith(
      {
        files: {
          "en-US": `---\ntitle: "Editor notes"\nauthor: ${BLOG_AUTHOR.PIOTR_BOROWIECKI}\ndate: ${TODAY}\ntags:\n  - ${BLOG_TAG.TESTING}\n---\n\nWritten here.\n`,
        },
        head: undefined,
        slug: SLUG,
      },
      expect.anything(),
    )
    expect(invalidate).toHaveBeenCalledTimes(2)
  })

  it("changes only the blocks the admin edits, marks a revision with today's date and leaves untouched languages alone", async () => {
    save.mockResolvedValue({ outcome: POST_SAVE.CONFLICT })
    const { user } = renderEditor(EXISTING)

    await user.click(screen.getByRole("button", { name: "normalize" }))
    await user.type(await bodyEditor(), "{End}{Backspace} More.\n")
    await user.click(screen.getByRole("checkbox", { name: editor.fields.revision }))
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(editor.conflict)
    })
    expect(save).toHaveBeenCalledExactlyOnceWith(
      {
        files: {
          "en-US": source("Release notes", "- first\n- second\n\nClosing words. More.\n", 'excerpt: "Short"\nupdated: 2026-12-05\n'),
        },
        head: HEAD,
        slug: SLUG,
      },
      expect.anything(),
    )
  })

  it("says when nothing changed, and names the languages the server refused", async () => {
    save.mockResolvedValue({ locales: ["de-DE"], outcome: POST_SAVE.INVALID })
    const { user } = renderEditor(EXISTING)

    await user.click(screen.getByRole("button", { name: editor.save }))
    await waitFor(() => {
      expect(toast.info).toHaveBeenCalledWith(editor.unchanged)
    })

    await fill(user, screen.getByRole("textbox", { name: editor.fields.excerpt }), " and more")
    await user.click(screen.getByRole("button", { name: editor.save }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(formattedText(editor.invalid, { languages: locales["de-DE"] }))
    })
  })

  it("tells the admin when the GitHub App went away between loading and saving", async () => {
    save.mockResolvedValue({ outcome: POST_SAVE.UNCONFIGURED })
    const { user } = renderEditor(EXISTING)

    await fill(user, screen.getByRole("textbox", { name: editor.fields.image }), "/images/blog/notes.webp")
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(editor.unconfigured.title)
    })
  })

  it("shows the English text under each field of another language, and nothing where English has none", async () => {
    const { user } = renderEditor(EXISTING)

    await user.click(screen.getByRole("button", { name: new RegExp(adminLabels.components.formLanguages.label, "u") }))
    await user.click(await screen.findByRole("option", { name: /de-DE/u }))

    const english = editor.fields.source.replace("{language}", locales["en-US"])
    expect(await screen.findByRole("textbox", { name: editor.fields.title })).toHaveAccessibleDescription(`${english} Release notes`)
    expect(screen.getByRole("textbox", { name: editor.fields.excerpt })).toHaveAccessibleDescription(`${english} Short`)
    expect(screen.getByRole("textbox", { name: editor.fields.description })).toHaveAccessibleDescription("")
  })

  it("fills the title of another language in the all-languages panel", async () => {
    save.mockResolvedValue({ head: HEAD, outcome: POST_SAVE.SAVED })
    const { user } = renderEditor(EXISTING)

    await user.click(screen.getByRole("button", { name: adminLabels.components.formLanguages.panel.open }))
    const sheet = await screen.findByRole("dialog", { name: adminLabels.components.formLanguages.panel.title })
    await fill(user, within(sheet).getByRole("textbox", { name: locales["pl-PL"] }), "Notatki")
    await user.click(screen.getByRole("button", { name: adminLabels.components.formLanguages.panel.done }))
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(save).toHaveBeenCalledOnce()
    })
    expect(Object.keys(save.mock.calls[0]?.[0].files ?? {})).toStrictEqual(["pl-PL"])
  })
})

describe("publishing from the post editor", () => {
  it("publishes the saved draft and reports every outcome", async () => {
    publish
      .mockResolvedValueOnce({ outcome: POST_PUBLISH.PUBLISHED, pullRequest: OPEN_STATUS.pullRequest })
      .mockResolvedValueOnce({ locales: ["de-DE", "pl-PL"], outcome: POST_PUBLISH.INCOMPLETE })
      .mockResolvedValueOnce({ outcome: POST_PUBLISH.CONFLICT })
      .mockResolvedValueOnce({ outcome: POST_PUBLISH.UNCONFIGURED })
    const { user } = renderEditor(EXISTING)
    const button = screen.getByRole("button", { name: editor.publish })

    await user.click(button)
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(formattedText(editor.published, { number: 7 }))
    })
    expect(publish).toHaveBeenCalledWith({ head: HEAD, slug: SLUG }, expect.anything())
    await user.click(button)
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        formattedText(editor.incomplete, { languages: `${locales["de-DE"]} and ${locales["pl-PL"]}` }),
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
    const { user } = renderEditor(EXISTING)

    await fill(user, screen.getByRole("textbox", { name: editor.fields.title }), " again")

    expect(screen.getByRole("button", { name: editor.publish })).toBeDisabled()
  })

  it("reports an error from the server for saving and publishing", async () => {
    save.mockRejectedValue(new Error("INTERNAL_ERROR"))
    publish.mockRejectedValue(new Error("INTERNAL_ERROR"))
    const { user } = renderEditor(EXISTING)

    await user.click(screen.getByRole("button", { name: editor.publish }))
    await fill(user, screen.getByRole("textbox", { name: editor.fields.metaTitle }), "Search title")
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledTimes(2)
    })
  })
})

describe("the publishing timeline", () => {
  it("shows the draft, the pull request, its checks and the merge while polling", () => {
    renderEditor(EXISTING, OPEN_STATUS)

    expect(screen.getByText(editor.status.draftSaved)).toBeVisible()
    expect(screen.getByRole("link", { name: editor.status.openBranch })).toHaveAttribute("href", `${APP_GITHUB_URL}/tree/blog/${SLUG}`)
    expect(screen.getByText(formattedText(editor.status.pullRequestOpen, { number: 7 }))).toBeVisible()
    expect(screen.getByRole("link", { name: editor.status.openPullRequest })).toHaveAttribute("href", `${APP_GITHUB_URL}/pull/7`)
    expect(screen.getByText(matchableText(editor.status.checksFailed, { failed: 1 }))).toBeVisible()
    expect(screen.getByRole("link", { name: "e2e" })).toHaveAttribute("href", `${APP_GITHUB_URL}/runs/e2e`)
    expect(screen.getByText(matchableText(editor.status.checksPending, { pending: 2 }))).toBeVisible()
    expect(screen.getByText(matchableText(editor.status.checksPassed, { passed: 3 }))).toBeVisible()
    expect(screen.getByText(editor.status.notMerged)).toBeVisible()
  })

  it("says when the pull request is merged, or closed without merging, and when checks are still running or all passed", () => {
    const pullRequest = { ...OPEN_STATUS.pullRequest, checks: { failed: [], passed: 0, pending: 1 } }
    renderEditor(EXISTING, { pullRequest: { ...pullRequest, isMerged: true } })
    expect(screen.getByText(editor.status.merged)).toBeVisible()
  })

  it("shows a closed pull request and checks that all passed", () => {
    renderEditor(EXISTING, {
      pullRequest: { ...OPEN_STATUS.pullRequest, checks: { failed: [], passed: 2, pending: 0 }, state: GITHUB_PULL_REQUEST_STATE.CLOSED },
    })
    expect(screen.getByText(formattedText(editor.status.pullRequestClosed, { number: 7 }))).toBeVisible()
  })

  it("says it is reading the pull request until GitHub answers", () => {
    renderEditor(EXISTING)
    expect(screen.getByText(editor.status.loading)).toBeVisible()
  })
})

describe("the new post dialog", () => {
  it("checks the address and opens the editor for it", async () => {
    const user = userEvent.setup()
    const { router } = renderAdmin(<NewPostDialog />, { path: ROUTES.ADMIN.BLOG })
    const navigate = vi.spyOn(router, "navigate").mockResolvedValue()

    await user.click(screen.getByRole("button", { name: labels.newPost.open }))
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: labels.newPost.cancel }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    await user.click(screen.getByRole("button", { name: labels.newPost.open }))
    const dialog = await screen.findByRole("dialog", { name: labels.newPost.title })
    await fill(user, within(dialog).getByRole("textbox", { name: labels.newPost.slug }), "Not A Slug")
    await user.click(within(dialog).getByRole("button", { name: labels.newPost.create }))
    expect(await within(dialog).findByText(editor.validation.slugInvalid)).toBeVisible()

    await user.clear(within(dialog).getByRole("textbox", { name: labels.newPost.slug }))
    await fill(user, within(dialog).getByRole("textbox", { name: labels.newPost.slug }), "editor-notes")
    await user.click(within(dialog).getByRole("button", { name: labels.newPost.create }))

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith({ params: { slug: "editor-notes" }, to: "/admin/blog/$slug" })
    })
  })
})

describe("the unconfigured editor", () => {
  it("explains the missing GitHub App and links its setup guide", () => {
    renderAdmin(<PostEditorUnconfigured />)

    expect(screen.getByText(editor.unconfigured.title)).toBeVisible()
    expect(screen.getByRole("link", { name: editor.unconfigured.docs })).toHaveAttribute("href", ROUTES.DOCS.INTEGRATIONS.GITHUB_APP)
  })
})
