import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { PostBodyEditor } from "~/src/presentation/components/custom/admin/blog/post-body-editor"

import labels from "~/messages/en-US/pages.admin.blog.json"

const { editor } = labels

const MARKDOWN =
  '* item\n\n<Callout type="warning" {...props} hidden>\nInside\n</Callout>\n\nThere are <RepositoryFact name="testFiles" /> files.\n\n```diff title="answer.diff"\n+const answer = 42\n```\n'

beforeEach(() => {
  Object.defineProperty(Range.prototype, "getBoundingClientRect", { configurable: true, value: () => new DOMRect() })
  Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: () => [] })
})

afterEach(() => {
  Reflect.deleteProperty(Range.prototype, "getBoundingClientRect")
  Reflect.deleteProperty(Range.prototype, "getClientRects")
})

describe("the body editor", () => {
  it("shows components as their source and code in any language in a code editor, reports the editor's normalisation apart from the admin's edits, and labels its toolbar", async () => {
    const onChange = vi.fn<(markdown: string) => void>()
    const onNormalize = vi.fn<(markdown: string) => void>()
    const user = userEvent.setup()
    renderAdmin({
      ui: (
        <PostBodyEditor
          aria-label={editor.fields.body}
          diffMarkdown=""
          lang={I18N.SUPPORTED_LOCALE.EN_US}
          markdown={MARKDOWN}
          onChange={onChange}
          onNormalize={onNormalize}
        />
      ),
    })

    const textbox = await screen.findByRole("textbox", { name: editor.fields.body })

    expect(screen.getByText('Callout type="warning" hidden')).toBeVisible()
    expect(screen.getByText('RepositoryFact name="testFiles"')).toBeVisible()
    await expect(screen.findByText("+const answer = 42")).resolves.toBeVisible()
    expect(screen.getByRole("radio", { name: editor.markdown.toolbar.bold })).toBeVisible()
    expect(screen.getByRole("radio", { name: editor.markdown.toolbar.source })).toBeVisible()
    expect(onNormalize).toHaveBeenCalledOnce()
    expect(onChange).not.toHaveBeenCalled()

    await user.click(textbox)
    await user.keyboard("x")
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(expect.stringContaining("x"))
    })
  })
})
