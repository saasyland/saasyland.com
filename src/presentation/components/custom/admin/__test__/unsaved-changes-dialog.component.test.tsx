import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vite-plus/test"

import { renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"

import labels from "~/messages/en-US/pages.admin.json"

const EDITOR_PATH = "/admin/blog/first-post"
const ELSEWHERE = "/admin/courses"

const messages = labels.components.unsavedChanges

const renderDialog = (isDirty: boolean) => {
  const { router } = renderAdmin({ path: EDITOR_PATH, ui: <UnsavedChangesDialog isDirty={isDirty} /> })

  const leave = (): void => {
    act(() => {
      router.history.push(ELSEWHERE)
    })
  }

  return { leave, router, user: userEvent.setup({ delay: null }) }
}

describe("unsaved changes dialog", () => {
  it("lets the admin leave a page without unsaved changes without asking", async () => {
    const { leave, router } = renderDialog(false)

    leave()

    await waitFor(() => {
      expect(router.history.location.pathname).toBe(ELSEWHERE)
    })
    expect(screen.queryByRole("alertdialog")).toBeNull()
  })

  it("asks before the admin leaves unsaved changes, and keeps the page when they keep editing", async () => {
    const { leave, router, user } = renderDialog(true)

    leave()

    const dialog = await screen.findByRole("alertdialog", { name: messages.title })
    expect(dialog).toHaveTextContent(messages.description)
    await user.click(screen.getByRole("button", { name: messages.stay }))

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull()
    })
    expect(router.history.location.pathname).toBe(EDITOR_PATH)
  })

  it("leaves the page when the admin discards the changes", async () => {
    const { leave, router, user } = renderDialog(true)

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
