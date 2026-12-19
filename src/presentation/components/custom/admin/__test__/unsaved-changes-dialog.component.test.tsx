import { startTransition, useLayoutEffect } from "react"
import { createRoot } from "react-dom/client"

import { useForm } from "@tanstack/react-form"
import { createBrowserHistory } from "@tanstack/react-router"
import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test"

import { TestProviders, createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { adminMessages, adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"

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
      <UnsavedChangesDialog form={form} />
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

const createTabRouter = () => {
  const history = createBrowserHistory()
  onTestFinished(() => {
    history.destroy()
  })

  return createTestRouter({ history })
}

const renderEditorInTab = () => {
  renderWithRouter({
    router: createTabRouter(),
    ui: (
      <IntlProvider locale="en-US" messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <Editor />
      </IntlProvider>
    ),
  })
}

const OnAppear = ({ onAppear }: { readonly onAppear: () => void }) => {
  useLayoutEffect(onAppear, [onAppear])

  return null
}

const typeInto = ({ input, value }: { readonly input: HTMLElement; readonly value: string }): void => {
  Reflect.set(HTMLInputElement.prototype, "value", value, input)
  input.dispatchEvent(new Event("input", { bubbles: true }))
}

const editWhenTheEditorAppears = (then: (router: ReturnType<typeof createTabRouter>) => void) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", false)
  const router = createTabRouter()
  const container = document.createElement("div")
  document.body.replaceChildren(container)
  const root = createRoot(container)
  onTestFinished(() => {
    root.unmount()
    document.body.replaceChildren()
    vi.unstubAllGlobals()
  })
  const edited = Promise.withResolvers<void>()
  const onAppear = (): void => {
    queueMicrotask(() => {
      typeInto({ input: screen.getByRole("textbox", { name: TITLE }), value: `${SAVED_TITLE}${EDIT}` })
      then(router)
      edited.resolve()
    })
  }
  startTransition(() => {
    root.render(
      <TestProviders queryClient={adminQueryClient()} router={router}>
        <IntlProvider locale="en-US" messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
          <Editor />
          <OnAppear onAppear={onAppear} />
        </IntlProvider>
      </TestProviders>,
    )
  })

  return { edited: edited.promise, router }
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

  it("asks before the admin leaves with an edit typed as the editor appears, before React has run its effects", async () => {
    const { edited, router } = editWhenTheEditorAppears((tab) => {
      tab.history.push(ELSEWHERE)
    })
    const { pathname } = router.history.location

    await edited

    expect(await screen.findByRole("alertdialog", { name: messages.title })).toBeVisible()
    expect(router.history.location.pathname).toBe(pathname)
  })

  it("keeps the tab open when it closes right after an edit typed as the editor appears, before React has run its effects", async () => {
    const unload = new Event("beforeunload", { cancelable: true })
    const { edited } = editWhenTheEditorAppears(() => {
      globalThis.dispatchEvent(unload)
    })

    await edited

    expect(unload.defaultPrevented).toBe(true)
  })

  it("lets the tab close without asking when nothing changed", () => {
    renderEditorInTab()
    const unload = new Event("beforeunload", { cancelable: true })

    globalThis.dispatchEvent(unload)

    expect(unload.defaultPrevented).toBe(false)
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
