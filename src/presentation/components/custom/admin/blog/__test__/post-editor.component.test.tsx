import type { ComponentProps } from "react"

import { screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { GITHUB } from "~/src/integrations/github/github.constants"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"

import { savePostDraftMutation } from "~/src/lib/blog/post-editor"
import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"

import { chooseLanguage } from "~/src/presentation/components/custom/admin/__test__/fixtures/form-languages"
import {
  POST_HEAD,
  POST_SLUG,
  TODAY,
  postSource,
  renderPostEditor,
} from "~/src/presentation/components/custom/admin/blog/__test__/fixtures/post-editor"
import type { PostBodyEditor } from "~/src/presentation/components/custom/admin/blog/post-body-editor"

import locales from "~/messages/en-US/locales.json"
import labels from "~/messages/en-US/pages.admin.blog.json"
import adminLabels from "~/messages/en-US/pages.admin.json"
import blogTags from "~/messages/en-US/pages.blog.json"

vi.mock(import("~/src/presentation/components/custom/admin/blog/post-body-editor"), () => ({
  PostBodyEditor: ({ "aria-label": label, markdown, onChange, onNormalize }: ComponentProps<typeof PostBodyEditor>) => (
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

const { editor } = labels
const { formLanguages } = adminLabels.components

const NEW_POST = { files: {}, head: undefined, outcome: READ_OUTCOME.READY, published: {}, pullRequest: undefined }

const bodyEditor = (): Promise<HTMLElement> => screen.findByRole("textbox", { name: editor.fields.body })

const savedFiles = () => vi.mocked(present(savePostDraftMutation.mutationFn)).mock.lastCall?.[0].files

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "info").mockReturnValue(0)
  vi.spyOn(savePostDraftMutation, "mutationFn").mockResolvedValue({ head: POST_HEAD, outcome: GITHUB.POST_SAVE.SAVED })
})

describe("the post editor", () => {
  it("starts a new post in English with no draft, no pull request and publishing off", async () => {
    await renderPostEditor({ post: NEW_POST })

    expect(screen.getByRole("heading", { level: 1, name: editor.newTitle })).toBeVisible()
    expect(screen.getByText(`/blog/${POST_SLUG}`)).toBeVisible()
    expect(screen.getByRole("button", { name: editor.publish })).toBeDisabled()
    expect(screen.getByText(editor.status.draftNone)).toBeVisible()
    expect(screen.getByText(editor.status.pullRequestNone)).toBeVisible()
    expect(screen.getByRole("textbox", { name: editor.fields.date })).toHaveValue(TODAY)
    await expect(bodyEditor()).resolves.toBeVisible()
  })

  it("asks for an English title before it saves anything", async () => {
    const { user } = await renderPostEditor({ post: NEW_POST })

    await user.click(screen.getByRole("button", { name: editor.save }))

    await expect(screen.findByText(editor.validation.titleRequired)).resolves.toBeVisible()
    expect(savePostDraftMutation.mutationFn).not.toHaveBeenCalled()
  })

  it("saves a new post as one formatted file per language that has a title", async () => {
    const { invalidateQueries, user } = await renderPostEditor({ post: NEW_POST })

    await fill({ field: screen.getByRole("textbox", { name: editor.fields.title }), text: "Editor notes", user })
    await user.type(await bodyEditor(), "Written here.")
    await user.click(screen.getByRole("button", { name: blogTags.tags.testing }))
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(editor.saved)
    })

    expect(savePostDraftMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      {
        files: {
          [I18N.SUPPORTED_LOCALE.EN_US]:
            `---\ntitle: "Editor notes"\nauthor: ${BLOG.AUTHOR.PIOTR_BOROWIECKI}\ndate: ${TODAY}\ntags:\n  - ${BLOG.TAG.TESTING}\n---\n\nWritten here.\n`,
        },
        head: undefined,
        slug: POST_SLUG,
      },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledTimes(2)
  })

  it("says when nothing changed, and names the languages the server refused", async () => {
    vi.spyOn(savePostDraftMutation, "mutationFn").mockResolvedValue({
      locales: [I18N.SUPPORTED_LOCALE.DE_DE],
      outcome: GITHUB.POST_SAVE.INVALID,
    })
    const { user } = await renderPostEditor()

    await user.click(screen.getByRole("button", { name: editor.save }))
    await waitFor(() => {
      expect(toast.info).toHaveBeenCalledWith(editor.unchanged)
    })

    await fill({ field: screen.getByRole("textbox", { name: editor.fields.excerpt }), text: " and more", user })
    await user.click(screen.getByRole("button", { name: editor.save }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        formattedText({ message: editor.invalid, values: { languages: locales[I18N.SUPPORTED_LOCALE.DE_DE] } }),
      )
    })
  })

  it("tells the admin when the GitHub App went away between loading and saving", async () => {
    vi.spyOn(savePostDraftMutation, "mutationFn").mockResolvedValue({ outcome: GITHUB.POST_SAVE.UNCONFIGURED })
    const { user } = await renderPostEditor()

    await fill({ field: screen.getByRole("textbox", { name: editor.fields.image }), text: "/images/blog/notes.webp", user })
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(editor.unconfigured.title)
    })
  })

  it("describes each field of another language with its locale and the English text, and only with its locale where English has none", async () => {
    const { user } = await renderPostEditor()

    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.DE_DE, user })

    const english = formattedText({ message: formLanguages.source, values: { language: locales[I18N.SUPPORTED_LOCALE.EN_US] } })

    await expect(screen.findByRole("textbox", { name: editor.fields.title })).resolves.toHaveAccessibleDescription(
      `de-DE ${english} Release notes`,
    )
    expect(screen.getByRole("textbox", { name: editor.fields.excerpt })).toHaveAccessibleDescription(`de-DE ${english} Short`)
    expect(screen.getByRole("textbox", { name: editor.fields.description })).toHaveAccessibleDescription(I18N.SUPPORTED_LOCALE.DE_DE)
  })

  it("fills the title of another language in the all-languages panel", async () => {
    const { user } = await renderPostEditor()

    await user.click(screen.getByRole("button", { name: formLanguages.panel.open }))
    const sheet = await screen.findByRole("dialog", { name: formLanguages.panel.title })
    await fill({ field: within(sheet).getByRole("textbox", { name: locales[I18N.SUPPORTED_LOCALE.PL_PL] }), text: "Notatki", user })
    await user.click(screen.getByRole("button", { name: formLanguages.panel.done }))
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(savePostDraftMutation.mutationFn).toHaveBeenCalledOnce()
    })

    const files = present(savedFiles())

    expect(Object.keys(files)).toStrictEqual([I18N.SUPPORTED_LOCALE.PL_PL])
  })
})

describe("saving the body of a post", () => {
  it("changes only the blocks the admin edits, marks a revision with today's date and leaves untouched languages alone", async () => {
    vi.spyOn(savePostDraftMutation, "mutationFn").mockResolvedValue({ outcome: GITHUB.POST_SAVE.CONFLICT })
    const { user } = await renderPostEditor()

    await user.click(await screen.findByRole("button", { name: "normalize" }))
    await user.type(await bodyEditor(), "{End}{Backspace} More.\n")
    await user.click(screen.getByRole("checkbox", { name: editor.fields.revision }))
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(editor.conflict)
    })

    expect(savePostDraftMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      {
        files: {
          [I18N.SUPPORTED_LOCALE.EN_US]: postSource({
            body: "- first\n- second\n\nClosing words. More.\n",
            extra: 'excerpt: "Short"\nupdated: 2026-12-05\n',
          }),
        },
        head: POST_HEAD,
        slug: POST_SLUG,
      },
      expect.anything(),
    )
  })

  it("keeps the body as the editor first normalized it without marking the post edited, so normalizing again never undoes an edit", async () => {
    vi.spyOn(savePostDraftMutation, "mutationFn").mockResolvedValue({ outcome: GITHUB.POST_SAVE.CONFLICT })
    const { user } = await renderPostEditor()
    const body = await bodyEditor()

    await user.click(await screen.findByRole("button", { name: "normalize" }))

    expect(screen.getByRole("button", { name: editor.publish })).toBeEnabled()

    await user.clear(body)
    await fill({ field: body, text: "* first\n* second\n\nClosing words. More.\n", user })
    await user.click(await screen.findByRole("button", { name: "normalize" }))
    await user.click(screen.getByRole("button", { name: editor.save }))

    await waitFor(() => {
      expect(savePostDraftMutation.mutationFn).toHaveBeenCalledOnce()
    })

    expect(savedFiles()).toStrictEqual({
      [I18N.SUPPORTED_LOCALE.EN_US]: postSource({ body: "- first\n- second\n\nClosing words. More.\n", extra: 'excerpt: "Short"\n' }),
    })
  })
})
