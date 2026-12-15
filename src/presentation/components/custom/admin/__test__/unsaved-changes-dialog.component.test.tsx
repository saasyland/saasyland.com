import { createRootRoute, createRoute } from "@tanstack/react-router"
import { act, cleanup, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { adminMessages } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"

import labels from "~/messages/en-US/components.custom.unsaved-changes-dialog.json"
import { ROUTES } from "~/src/routes"

const rootRoute = createRootRoute()
const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: ROUTES.ADMIN.COURSES.CREATE }),
  createRoute({ getParentRoute: () => rootRoute, path: ROUTES.ADMIN.COURSES.INDEX }),
])

const renderDialog = (isUnsaved: () => boolean) => {
  const router = createTestRouter(ROUTES.ADMIN.COURSES.CREATE, routeTree)
  renderWithRouter(
    <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
      <UnsavedChangesDialog isUnsaved={isUnsaved} />
    </IntlProvider>,
    { router },
  )
  const leave = (): void => {
    act(() => {
      void router.navigate({ to: ROUTES.ADMIN.COURSES.INDEX })
    })
  }
  return { leave, pathname: () => router.history.location.pathname }
}

afterEach(() => {
  cleanup()
})

describe("UnsavedChangesDialog", () => {
  it("lets the admin leave a page without unsaved changes without asking", async () => {
    const { leave, pathname } = renderDialog(() => false)

    leave()

    await waitFor(() => {
      expect(pathname()).toBe(ROUTES.ADMIN.COURSES.INDEX)
    })
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  it("asks before the admin leaves unsaved changes, keeps the page when the admin keeps editing and leaves when the admin discards them", async () => {
    const user = userEvent.setup()
    const { leave, pathname } = renderDialog(() => true)

    leave()
    const dialog = await screen.findByRole("alertdialog", { name: labels.title })
    expect(dialog).toHaveTextContent(labels.description)

    await user.click(screen.getByRole("button", { name: labels.keepEditing }))
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    })
    expect(pathname()).toBe(ROUTES.ADMIN.COURSES.CREATE)

    leave()
    await user.click(await screen.findByRole("button", { name: labels.discard }))
    await waitFor(() => {
      expect(pathname()).toBe(ROUTES.ADMIN.COURSES.INDEX)
    })
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  it("keeps the page when the admin closes the question with Escape", async () => {
    const user = userEvent.setup()
    const { leave, pathname } = renderDialog(() => true)

    leave()
    await screen.findByRole("alertdialog", { name: labels.title })
    await user.keyboard("{Escape}")

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    })
    expect(pathname()).toBe(ROUTES.ADMIN.COURSES.CREATE)
  })
})
