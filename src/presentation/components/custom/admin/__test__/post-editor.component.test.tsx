import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { fill } from "~/src/platform/testing/lib/fill"
import { present } from "~/src/platform/testing/lib/present"

import { GITHUB_PULL_REQUEST_STATE, POST_PUBLISH, POST_SAVE } from "~/src/integrations/github/github.constants"
import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { BLOG_AUTHOR, BLOG_TAG } from "~/src/data/blog"

import { type PublishStatus, type publishPostMutation, publishStatusQuery, type savePostDraftMutation } from "~/src/lib/post-editor"
import type { EditablePost, PublishPullRequest } from "~/src/lib/post-publish"

import { adminQueryClient, renderAdmin, renderAdminRoute } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { NewPostDialog } from "~/src/presentation/components/custom/admin/blog/new-post-dialog"
import type { PostBodyEditorProps } from "~/src/presentation/components/custom/admin/blog/post-body-editor"
import { PostEditor } from "~/src/presentation/components/custom/admin/blog/post-editor"
import { PostEditorUnconfigured } from "~/src/presentation/components/custom/admin/blog/post-editor-unconfigured"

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
  PostBodyEditor: ({ "aria-label": label, markdown, onChange, onNormalize }: PostBodyEditorProps) => (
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
    publishStatusQuery: (input) => ({ ...actual.publishStatusQuery(input), queryFn: () => Promise.withResolvers<PublishStatus>().promise }),
    savePostDraftMutation: { ...actual.savePostDraftMutation, mutationFn: save },
  }
})

const { editor } = labels
const SLUG = "notes"
const TODAY = "2026-12-05"
const HEAD = "a".repeat(40)

const source = ({ body, extra = "", title }: { readonly body: string; readonly extra?: string; readonly title: string }): string =>
  `---\ntitle: "${title}"\nauthor: ${BLOG_AUTHOR.PIOTR_BOROWIECKI}\ndate: 2026-11-01\ntags:\n  - ${BLOG_TAG.RELEASE}\n${extra}---\n\n${body}`

const EXISTING: EditablePost = {
  configured: true,
  files: {
    "de-DE": "---\n- not a mapping\n---\n\nText.\n",
    "en-US": source({ body: "- first\n- second\n\nClosing words.\n", extra: 'excerpt: "Short"\n', title: "Release notes" }),
  },
  head: HEAD,
  published: { "en-US": source({ body: "Old body.\n", title: "Release notes" }) },
  pullRequest: undefined,
}

const NEW_POST: EditablePost = { configured: true, files: {}, head: undefined, published: {}, pullRequest: undefined }

const PULL_REQUEST: PublishPullRequest = {
  checks: { failed: [{ name: "e2e", url: `${APP_GITHUB_URL}/runs/e2e` }], passed: 3, pending: 2 },
  head: HEAD,
  isMerged: false,
  number: 7,
  state: GITHUB_PULL_REQUEST_STATE.OPEN,
  url: `${APP_GITHUB_URL}/pull/7`,
}

const renderEditor = async ({ post, status }: { readonly post: EditablePost; readonly status?: PublishStatus }) => {
  const queryClient = adminQueryClient()
  if (status) {
    queryClient.setQueryData(publishStatusQuery({ slug: SLUG }).queryKey, status)
  }

  const invalidate = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  await renderAdminRoute({
    Page: () => <PostEditor post={post} today={TODAY} />,
    path: "/admin/blog/$slug",
    queryClient,
    url: `/admin/blog/${SLUG}`,
  })

  return { invalidate, user: userEvent.setup() }
}

const bodyEditor = (): Promise<HTMLElement> => screen.findByRole("textbox", { name: editor.fields.body })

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
    await renderEditor({ post: NEW_POST, status: { pullRequest: undefined } })

    expect(screen.getByRole("heading", { level: 1, name: editor.newTitle })).toBeVisible()
    expect(screen.getByText(`/blog/${SLUG}`)).toBeVisible()
    expect(screen.getByRole("button", { name: editor.publish })).toBeDisabled()
    expect(screen.getByText(editor.status.draftNone)).toBeVisible()
    expect(screen.getByText(editor.status.pullRequestNone)).toBeVisible()
    expect(screen.getByRole("textbox", { name: editor.fields.date })).toHaveValue(TODAY)
    await expect(bodyEditor()).resolves.toBeVisible()
  })

  it("asks for an English title before it saves anything", async () => {
    const { user } = await renderEditor({ post: NEW_POST })

    await user.click(screen.getByRole("button", { name: editor.save }))

    await expect(screen.findByText(editor.validation.titleRequired)).resolves.toBeVisible()
    expect(save).not.toHaveBeenCalled()
  })

  it("saves a new post as one formatted file per language that has a title", async () => {
    save.mockResolvedValue({ head: HEAD, outcome: POST_SAVE.SAVED })
    const { invalidate, user } = await renderEditor({ post: NEW_POST })

    await fill({ field: screen.getByRole("textbox", { name: editor.fields.title }), text: "Editor notes", user })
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

  it("says when nothing changed, and names the languages the server refused", async () => {
    save.mockResolvedValue({ locales: ["de-DE"], outcome: POST_SAVE.INVALID })
    const { user } = await renderEditor({ post: EXISTING })

    await user.click(screen.getByRole("button", { name: editor.save }))
    await waitFor(() => {
      expect(toast.info).toHaveBeenCalledWith(editor.unchanged)
    })

    await fill({ field: screen.getByRole("textbox", { name: editor.fields.excerpt }), text: " and more", user })
    await user.click(screen.getByRole("button", { name: editor.save }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(formattedText({ message: editor.invalid, values: { languages: locales["de-DE"] } }))
    })
  })

  it("tells the admin when the GitHub App went away between loading and saving", async () => {
    save.mockResolvedValue({ outcome: POST_SAVE.UNCONFIGURED })
    const { user } = await renderEditor({ post: EXISTING })

    await fill({ field: screen.getByRole("textbox", { name: editor.fields.image }), text: "/images/blog/notes.webp", user })
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(editor.unconfigured.title)
    })
  })

  it("describes each field of another language with its locale and the English text, and only with its locale where English has none", async () => {
    const { user } = await renderEditor({ post: EXISTING })

    await user.click(screen.getByRole("button", { name: new RegExp(adminLabels.components.formLanguages.label, "u") }))
    await user.click(await screen.findByRole("option", { name: /de-DE/u }))

    const english = formattedText({ message: adminLabels.components.formLanguages.source, values: { language: locales["en-US"] } })

    await expect(screen.findByRole("textbox", { name: editor.fields.title })).resolves.toHaveAccessibleDescription(
      `de-DE ${english} Release notes`,
    )
    expect(screen.getByRole("textbox", { name: editor.fields.excerpt })).toHaveAccessibleDescription(`de-DE ${english} Short`)
    expect(screen.getByRole("textbox", { name: editor.fields.description })).toHaveAccessibleDescription("de-DE")
  })

  it("fills the title of another language in the all-languages panel", async () => {
    save.mockResolvedValue({ head: HEAD, outcome: POST_SAVE.SAVED })
    const { user } = await renderEditor({ post: EXISTING })

    await user.click(screen.getByRole("button", { name: adminLabels.components.formLanguages.panel.open }))
    const sheet = await screen.findByRole("dialog", { name: adminLabels.components.formLanguages.panel.title })
    await fill({ field: within(sheet).getByRole("textbox", { name: locales["pl-PL"] }), text: "Notatki", user })
    await user.click(screen.getByRole("button", { name: adminLabels.components.formLanguages.panel.done }))
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(save).toHaveBeenCalledOnce()
    })

    const [savedPost] = present(save.mock.lastCall)

    expect(Object.keys(present(savedPost.files))).toStrictEqual(["pl-PL"])
  })
})

describe("saving the body of a post", () => {
  it("changes only the blocks the admin edits, marks a revision with today's date and leaves untouched languages alone", async () => {
    save.mockResolvedValue({ outcome: POST_SAVE.CONFLICT })
    const { user } = await renderEditor({ post: EXISTING })

    await user.click(await screen.findByRole("button", { name: "normalize" }))
    await user.type(await bodyEditor(), "{End}{Backspace} More.\n")
    await user.click(screen.getByRole("checkbox", { name: editor.fields.revision }))
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(editor.conflict)
    })

    expect(save).toHaveBeenCalledExactlyOnceWith(
      {
        files: {
          "en-US": source({
            body: "- first\n- second\n\nClosing words. More.\n",
            extra: 'excerpt: "Short"\nupdated: 2026-12-05\n',
            title: "Release notes",
          }),
        },
        head: HEAD,
        slug: SLUG,
      },
      expect.anything(),
    )
  })

  it("keeps the body as the editor first normalized it without marking the post edited, so normalizing again never undoes an edit", async () => {
    save.mockResolvedValue({ outcome: POST_SAVE.CONFLICT })
    const { user } = await renderEditor({ post: EXISTING })
    const body = await bodyEditor()

    await user.click(await screen.findByRole("button", { name: "normalize" }))

    expect(screen.getByRole("button", { name: editor.publish })).toBeEnabled()

    await user.clear(body)
    await fill({ field: body, text: "* first\n* second\n\nClosing words. More.\n", user })
    await user.click(await screen.findByRole("button", { name: "normalize" }))
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(save).toHaveBeenCalledOnce()
    })

    const [savedPost] = present(save.mock.lastCall)

    expect(savedPost.files).toStrictEqual({
      "en-US": source({ body: "- first\n- second\n\nClosing words. More.\n", extra: 'excerpt: "Short"\n', title: "Release notes" }),
    })
  })
})

describe("publishing from the post editor", () => {
  it("publishes the saved draft and reports every outcome", async () => {
    publish
      .mockResolvedValueOnce({ outcome: POST_PUBLISH.PUBLISHED, pullRequest: PULL_REQUEST })
      .mockResolvedValueOnce({ locales: ["de-DE", "pl-PL"], outcome: POST_PUBLISH.INCOMPLETE })
      .mockResolvedValueOnce({ outcome: POST_PUBLISH.CONFLICT })
      .mockResolvedValueOnce({ outcome: POST_PUBLISH.UNCONFIGURED })
    const { user } = await renderEditor({ post: EXISTING })
    const button = screen.getByRole("button", { name: editor.publish })

    await user.click(button)
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(formattedText({ message: editor.published, values: { number: 7 } }))
    })

    expect(publish).toHaveBeenCalledWith({ head: HEAD, slug: SLUG }, expect.anything())

    await user.click(button)
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        formattedText({ message: editor.incomplete, values: { languages: `${locales["de-DE"]} and ${locales["pl-PL"]}` } }),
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
    const { user } = await renderEditor({ post: EXISTING })

    await fill({ field: screen.getByRole("textbox", { name: editor.fields.title }), text: " again", user })

    expect(screen.getByRole("button", { name: editor.publish })).toBeDisabled()
  })

  it("reports an error from the server for saving and publishing", async () => {
    save.mockRejectedValue(new Error("INTERNAL_ERROR"))
    publish.mockRejectedValue(new Error("INTERNAL_ERROR"))
    const { user } = await renderEditor({ post: EXISTING })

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
    await renderEditor({ post: EXISTING, status: { pullRequest: PULL_REQUEST } })

    expect(screen.getByText(editor.status.draftSaved)).toBeVisible()
    expect(screen.getByRole("link", { name: editor.status.openBranch })).toHaveAttribute("href", `${APP_GITHUB_URL}/tree/blog/${SLUG}`)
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
    await renderEditor({ post: EXISTING, status: { pullRequest: { ...pullRequest, isMerged: true } } })

    expect(screen.getByText(editor.status.merged)).toBeVisible()
  })

  it("shows a closed pull request and checks that all passed", async () => {
    await renderEditor({
      post: EXISTING,
      status: {
        pullRequest: { ...PULL_REQUEST, checks: { failed: [], passed: 2, pending: 0 }, state: GITHUB_PULL_REQUEST_STATE.CLOSED },
      },
    })

    expect(screen.getByText(formattedText({ message: editor.status.pullRequestClosed, values: { number: 7 } }))).toBeVisible()
  })

  it("says it is reading the pull request until GitHub answers", async () => {
    await renderEditor({ post: EXISTING })

    expect(screen.getByText(editor.status.loading)).toBeVisible()
  })
})

describe("the new post dialog", () => {
  it("checks the address and opens the editor for it", async () => {
    const user = userEvent.setup()
    const { router } = renderAdmin({ path: ROUTES.ADMIN.BLOG, ui: <NewPostDialog /> })
    const navigate = vi.spyOn(router, "navigate").mockResolvedValue()

    await user.click(screen.getByRole("button", { name: labels.newPost.open }))
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: labels.newPost.cancel }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    await user.click(screen.getByRole("button", { name: labels.newPost.open }))
    const dialog = await screen.findByRole("dialog", { name: labels.newPost.title })
    await fill({ field: within(dialog).getByRole("textbox", { name: labels.newPost.slug }), text: "Not A Slug", user })
    await user.click(within(dialog).getByRole("button", { name: labels.newPost.create }))

    await expect(within(dialog).findByText(editor.validation.slugInvalid)).resolves.toBeVisible()

    await user.clear(within(dialog).getByRole("textbox", { name: labels.newPost.slug }))
    await fill({ field: within(dialog).getByRole("textbox", { name: labels.newPost.slug }), text: "editor-notes", user })
    await user.click(within(dialog).getByRole("button", { name: labels.newPost.create }))

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith({ params: { slug: "editor-notes" }, to: "/admin/blog/$slug" })
    })
  })
})

describe("the unconfigured editor", () => {
  it("explains the missing GitHub App and links its setup guide", () => {
    renderAdmin({ ui: <PostEditorUnconfigured /> })

    expect(screen.getByText(editor.unconfigured.title)).toBeVisible()
    expect(screen.getByRole("link", { name: editor.unconfigured.docs })).toHaveAttribute("href", ROUTES.DOCS.INTEGRATIONS.GITHUB_APP)
  })
})
