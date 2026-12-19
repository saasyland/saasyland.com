import { useForm } from "@tanstack/react-form"
import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vite-plus/test"

import { renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UnsavedChangesDialog, selectUnsavedChanges } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"

import labels from "~/messages/en-US/pages.admin.json"

const EDITOR_PATH = "/admin/blog/first-post"
const ELSEWHERE = "/admin/courses"
const TITLE = "Title"
const SAVE = "Save"
const SAVED_TITLE = "First post"
const EDIT = "!"

const messages = labels.components.unsavedChanges

const Editor = () => {
  const form = useForm({ defaultValues: { title: SAVED_TITLE } })

  return (
    <>
      <form.Field name="title">
        {(field) => (
          <input
            aria-label={TITLE}
            onChange={(event) => {
              field.handleChange(event.target.value)
            }}
            value={field.state.value}
          />
        )}
      </form.Field>
      <button
        onClick={() => {
          form.reset({ title: `${SAVED_TITLE}${EDIT}` }, { keepDefaultValues: true })
        }}
        type="button"
      >
        {SAVE}
      </button>
      <form.Subscribe selector={selectUnsavedChanges}>
        {(hasUnsavedChanges) => <UnsavedChangesDialog hasUnsavedChanges={hasUnsavedChanges} />}
      </form.Subscribe>
    </>
  )
}

const renderEditor = () => {
  const { router } = renderAdmin({ path: EDITOR_PATH, ui: <Editor /> })

  const leave = (): void => {
    act(() => {
      router.history.push(ELSEWHERE)
    })
  }

  return { leave, router, title: screen.getByRole("textbox", { name: TITLE }), user: userEvent.setup({ delay: null }) }
}

const expectLeft = async (router: ReturnType<typeof renderEditor>["router"]): Promise<void> => {
  await waitFor(() => {
    expect(router.history.location.pathname).toBe(ELSEWHERE)
  })
  expect(screen.queryByRole("alertdialog")).toBeNull()
}

describe("unsaved changes dialog", () => {
  it("lets the admin leave a page without unsaved changes without asking", async () => {
    const { leave, router } = renderEditor()

    leave()

    await expectLeft(router)
  })

  it("lets the admin leave without asking once an edit is typed back to the saved text", async () => {
    const { leave, router, title, user } = renderEditor()

    await user.type(title, `${EDIT}{Backspace}`)
    expect(title).toHaveValue(SAVED_TITLE)
    leave()

    await expectLeft(router)
  })

  it("lets the admin leave without asking right after a save, before the saved text comes back as the form's defaults", async () => {
    const { leave, router, title, user } = renderEditor()

    await user.type(title, EDIT)
    await user.click(screen.getByRole("button", { name: SAVE }))
    leave()

    await expectLeft(router)
  })

  it("asks before the admin leaves unsaved changes, and keeps the page when they keep editing", async () => {
    const { leave, router, title, user } = renderEditor()

    await user.type(title, EDIT)
    leave()

    const dialog = await screen.findByRole("alertdialog", { name: messages.title })
    expect(dialog).toHaveTextContent(messages.description)
    await user.click(screen.getByRole("button", { name: messages.stay }))

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull()
    })
    expect(router.history.location.pathname).toBe(EDITOR_PATH)
    expect(title).toHaveValue(`${SAVED_TITLE}${EDIT}`)
  })

  it("leaves the page when the admin discards the changes", async () => {
    const { leave, router, title, user } = renderEditor()

    await user.type(title, EDIT)
    leave()
    await user.click(await screen.findByRole("button", { name: messages.leave }))

    await waitFor(() => {
      expect(router.history.location.pathname).toBe(ELSEWHERE)
    })
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull()
    })
  })
})
