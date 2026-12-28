import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vite-plus/test"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { present } from "~/src/lib/testing/lib/present"

import { SidebarProvider } from "~/src/presentation/components/shadcn/sidebar"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UserWidget } from "~/src/presentation/components/custom/admin/user-widget"

import sessionMessages from "~/messages/en-US/auth.session.json"
import shortcutsMessages from "~/messages/en-US/components.custom.keyboard-shortcuts.json"
import adminMessages from "~/messages/en-US/pages.admin.json"
import { ROUTES } from "~/src/routes"

const labels = adminMessages.components.userWidget

const renderUserWidget = (queryClient = adminQueryClient()) =>
  renderAdmin({
    queryClient,
    ui: (
      <SidebarProvider>
        <UserWidget />
      </SidebarProvider>
    ),
  })

describe("user widget", () => {
  it("opens the account menu with settings, the customer workspace, the keyboard shortcuts and sign out", async () => {
    renderUserWidget()

    await userEvent.click(screen.getByRole("button", { name: /Test User/u }))

    const items = await screen.findAllByRole("menuitem")

    expect(items.map((item) => item.textContent)).toStrictEqual([
      labels.settings,
      labels.workspace,
      shortcutsMessages.title,
      sessionMessages.signOut,
    ])
    expect(screen.getAllByText("Test User")).toHaveLength(1)
  })

  it.each([
    [labels.settings, ROUTES.ADMIN.SETTINGS],
    [labels.workspace, ROUTES.APP.INDEX],
  ])("opens %s from the account menu", async (item, path) => {
    const { router } = renderUserWidget()
    const navigate = vi.spyOn(router, "navigate").mockResolvedValue()

    await userEvent.click(screen.getByRole("button", { name: /Test User/u }))
    await userEvent.click(await screen.findByRole("menuitem", { name: item }))

    expect(navigate).toHaveBeenCalledWith({ to: path })
  })

  it("lists the keyboard shortcuts from the account menu, so they can be found without the keyboard", async () => {
    renderUserWidget()

    await userEvent.click(screen.getByRole("button", { name: /Test User/u }))
    await userEvent.click(await screen.findByRole("menuitem", { name: shortcutsMessages.title }))

    await expect(screen.findByRole("dialog", { name: shortcutsMessages.title })).resolves.toHaveTextContent(
      shortcutsMessages.scopes.palette,
    )
  })

  it("uses the email address when the signed-in user has no display name", () => {
    const queryClient = adminQueryClient()
    const session = present(queryClient.getQueryData(getCurrentSessionQuery.queryKey))
    queryClient.setQueryData(getCurrentSessionQuery.queryKey, { ...session, user: { ...session.user, name: "" } })
    renderUserWidget(queryClient)

    expect(screen.getByRole("button", { name: new RegExp(session.user.email, "u") })).toBeVisible()
  })

  it("hides the account once the session ends", () => {
    const queryClient = adminQueryClient()
    queryClient.setQueryData(getCurrentSessionQuery.queryKey, null)
    const { container } = renderAdmin({ queryClient, ui: <UserWidget /> })

    expect(container).toBeEmptyDOMElement()
  })
})
