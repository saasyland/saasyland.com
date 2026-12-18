import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vite-plus/test"

import { SidebarProvider } from "~/src/presentation/components/shadcn/sidebar"

import { renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UserWidget } from "~/src/presentation/components/custom/admin/user-widget"

import authSessionMessages from "~/messages/en-US/auth.session.json"
import shortcutsMessages from "~/messages/en-US/components.custom.keyboard-shortcuts.json"
import pagesAdminMessages from "~/messages/en-US/pages.admin.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/hooks/use-mobile"), () => ({
  useIsMobile: () => false,
}))

describe("user widget", () => {
  it("opens the account menu with settings, the customer workspace, the keyboard shortcuts and sign out", async () => {
    expect.hasAssertions()

    renderAdmin({
      ui: (
        <SidebarProvider>
          <UserWidget />
        </SidebarProvider>
      ),
    })

    await userEvent.click(screen.getByRole("button", { name: /Test User/u }))

    const items = await screen.findAllByRole("menuitem")

    expect(items.map((item) => item.textContent)).toStrictEqual([
      pagesAdminMessages.components.userWidget.settings,
      pagesAdminMessages.components.userWidget.workspace,
      shortcutsMessages.title,
      authSessionMessages.signOut,
    ])
    expect(screen.getAllByText("Test User")).toHaveLength(1)
  })

  it.each([
    [pagesAdminMessages.components.userWidget.settings, ROUTES.ADMIN.SETTINGS],
    [pagesAdminMessages.components.userWidget.workspace, ROUTES.APP.INDEX],
  ])("opens %s from the account menu", async (item, path) => {
    const { router } = renderAdmin({
      ui: (
        <SidebarProvider>
          <UserWidget />
        </SidebarProvider>
      ),
    })
    const navigate = vi.spyOn(router, "navigate").mockResolvedValue()

    await userEvent.click(screen.getByRole("button", { name: /Test User/u }))
    await userEvent.click(await screen.findByRole("menuitem", { name: item }))

    expect(navigate).toHaveBeenCalledWith({ to: path })
  })

  it("lists the keyboard shortcuts from the account menu, so they can be found without the keyboard", async () => {
    renderAdmin({
      ui: (
        <SidebarProvider>
          <UserWidget />
        </SidebarProvider>
      ),
    })

    await userEvent.click(screen.getByRole("button", { name: /Test User/u }))
    await userEvent.click(await screen.findByRole("menuitem", { name: shortcutsMessages.title }))

    expect(await screen.findByRole("dialog", { name: shortcutsMessages.title })).toHaveTextContent(shortcutsMessages.scopes.palette)
  })
})
