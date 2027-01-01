import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { assert, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { removeUserData } from "~/src/integrations/better-auth/auth.session"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { AppError } from "~/src/modules/_core/utils/errors"
import { SESSION } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import type { banUserMutation } from "~/src/modules/user/use-cases/ban-user"
import type { createUserMutation } from "~/src/modules/user/use-cases/create-user"
import type { deleteUserMutation } from "~/src/modules/user/use-cases/delete-user"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import type { impersonateUserMutation } from "~/src/modules/user/use-cases/impersonate-user"
import type { renameUserMutation } from "~/src/modules/user/use-cases/rename-user"
import type { setUserPasswordMutation } from "~/src/modules/user/use-cases/set-user-password"
import type { setUserRoleMutation } from "~/src/modules/user/use-cases/set-user-role"
import type { unbanUserMutation } from "~/src/modules/user/use-cases/unban-user"
import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

import { Route as UsersRoute } from "~/src/routes/admin.users.all"

import { downloadFile } from "~/src/lib/files/download"
import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"

import { adminMessages, adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { adminUser } from "~/src/presentation/components/custom/admin/__test__/fixtures/auth"
import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import statusLabels from "~/messages/en-US/components.custom.user-status-badge.json"
import errorsMessages from "~/messages/en-US/errors.json"
import pagesAdminUsersMessages from "~/messages/en-US/pages.admin.users.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/lib/files/download"), { spy: true })

const ban = vi.hoisted(() => vi.fn<NonNullable<typeof banUserMutation.mutationFn>>())
const unban = vi.hoisted(() => vi.fn<NonNullable<typeof unbanUserMutation.mutationFn>>())
const remove = vi.hoisted(() => vi.fn<NonNullable<typeof deleteUserMutation.mutationFn>>())
const resetPassword = vi.hoisted(() => vi.fn<NonNullable<typeof setUserPasswordMutation.mutationFn>>())
const create = vi.hoisted(() => vi.fn<NonNullable<typeof createUserMutation.mutationFn>>())
const update = vi.hoisted(() => vi.fn<NonNullable<typeof renameUserMutation.mutationFn>>())
const setRole = vi.hoisted(() => vi.fn<NonNullable<typeof setUserRoleMutation.mutationFn>>())
const impersonate = vi.hoisted(() => vi.fn<NonNullable<typeof impersonateUserMutation.mutationFn>>())
const removeUserDataMock = vi.hoisted(() => vi.fn<typeof removeUserData>())

vi.mock(import("~/src/integrations/better-auth/auth.session"), async (importOriginal) => ({
  ...(await importOriginal()),
  removeUserData: removeUserDataMock,
}))
vi.mock(import("~/src/modules/user/use-cases/ban-user"), () => ({
  banUserMutation: { mutationFn: ban, mutationKey: USER.MUTATION_KEYS.BAN },
}))
vi.mock(import("~/src/modules/user/use-cases/unban-user"), () => ({
  unbanUserMutation: { mutationFn: unban, mutationKey: USER.MUTATION_KEYS.UNBAN },
}))
vi.mock(import("~/src/modules/user/use-cases/delete-user"), () => ({
  deleteUserMutation: { mutationFn: remove, mutationKey: USER.MUTATION_KEYS.DELETE },
}))
vi.mock(import("~/src/modules/user/use-cases/set-user-password"), () => ({
  setUserPasswordMutation: { mutationFn: resetPassword, mutationKey: USER.MUTATION_KEYS.SET_PASSWORD },
}))
vi.mock(import("~/src/modules/user/use-cases/create-user"), () => ({
  createUserMutation: { mutationFn: create, mutationKey: USER.MUTATION_KEYS.CREATE },
}))
vi.mock(import("~/src/modules/user/use-cases/rename-user"), () => ({
  renameUserMutation: { mutationFn: update, mutationKey: USER.MUTATION_KEYS.RENAME },
}))
vi.mock(import("~/src/modules/user/use-cases/set-user-role"), () => ({
  setUserRoleMutation: { mutationFn: setRole, mutationKey: USER.MUTATION_KEYS.SET_ROLE },
}))
vi.mock(import("~/src/modules/user/use-cases/impersonate-user"), () => ({
  impersonateUserMutation: { mutationFn: impersonate, mutationKey: USER.MUTATION_KEYS.IMPERSONATE },
}))

const labels = pagesAdminUsersMessages
const menuLabel = (name: string): string => formattedText({ message: labels.actions.row.menu, values: { name } })
const ada = adminUser()
const FORBIDDEN = new AppError(ERROR_CODES.FORBIDDEN)

const renderUsers = ({ signedInAs = "admin", users = [ada] }: { readonly signedInAs?: string; readonly users?: User["select"][] } = {}) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ id: signedInAs, role: AUTH.ROLE.ADMIN }))
  queryClient.setQueryData(getUsersPageQuery().queryKey, { pendingVerification: 0, readAt: fixtureDate, rows: users, total: users.length })
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()

  const Page = present(UsersRoute.options.component)

  return { ...renderAdmin({ queryClient, ui: <Page /> }), invalidateQueries, user: userEvent.setup({ delay: null }) }
}

const openMenu = async ({ name = ada.name, user }: { readonly name?: string; readonly user: ReturnType<typeof userEvent.setup> }) => {
  await user.click(screen.getByRole("button", { name: menuLabel(name) }))
}

const chooseAction = async ({ action, user }: { readonly action: string; readonly user: ReturnType<typeof userEvent.setup> }) => {
  await openMenu({ user })
  await user.click(screen.getByRole("menuitem", { name: action }))
}

const fillNewUser = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: labels.actions.addUser }))
  const dialog = screen.getByRole("dialog")
  await fill({ field: within(dialog).getByLabelText(labels.actions.createDialog.name), text: "Grace Hopper", user })
  await fill({ field: within(dialog).getByLabelText(labels.actions.createDialog.email), text: "grace@example.com", user })
  await fill({ field: within(dialog).getByLabelText(labels.actions.createDialog.password), text: "StrongerPass1!", user })

  return dialog
}

const openRoles = async (user: ReturnType<typeof userEvent.setup>) => {
  await openMenu({ user })
  await user.click(screen.getByRole("menuitem", { name: labels.actions.row.changeRole }))
}

const menuItems = (): string[] => screen.getAllByRole("menuitem").map((item) => item.textContent)

beforeEach(() => {
  ban.mockResolvedValue()
  unban.mockResolvedValue()
  remove.mockResolvedValue({ success: true })
  resetPassword.mockResolvedValue({ status: true })
  create.mockResolvedValue({ id: "grace", name: "Test User" })
  update.mockResolvedValue()
  setRole.mockResolvedValue()
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("admin user management", () => {
  it("shows when each account was created and updated in the admin's own time zone, labelled, beside the account's zone", async () => {
    const queryClient = adminQueryClient()
    queryClient.setQueryData(getUsersPageQuery().queryKey, { pendingVerification: 0, readAt: fixtureDate, rows: [ada], total: 1 })

    const Page = present(UsersRoute.options.component)

    renderAdmin({
      queryClient,
      ui: (
        <IntlProvider formats={I18N.FORMATS} locale={I18N.SUPPORTED_LOCALE.EN_US} messages={adminMessages} timeZone="America/New_York">
          <Page />
        </IntlProvider>
      ),
    })
    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByRole("button", { name: gridMessages.toolbar.columns }))
    await user.click(screen.getByRole("menuitemcheckbox", { name: labels.table.headers.updatedAt }))
    await user.click(screen.getByRole("menuitemcheckbox", { name: labels.table.headers.timezone }))
    await user.keyboard("{Escape}")

    const [, row] = within(screen.getByRole("table")).getAllByRole("row")
    assert(row, "Missing user row")

    expect(within(row).getAllByText("Jan 1, 2025, 7:00 AM EST")).toHaveLength(2)
    expect(within(row).getByText(ada.timezone)).toBeVisible()
  })

  it("renders user details, links each name to its profile and supports individual and page selection", async () => {
    renderUsers({
      users: [
        ada,
        adminUser({ emailVerified: false, id: "pending", image: "https://example.com/grace.jpg", name: "Grace", twoFactorEnabled: true }),
        adminUser({ banned: true, id: "banned", image: "https://example.com/linus.jpg", name: "Linus" }),
        adminUser({ banned: true, id: "nameless", name: "" }),
      ],
    })

    expect(screen.getAllByText("ada@example.com")[0]).toBeVisible()
    expect(screen.getByRole("link", { name: ada.name })).toHaveAttribute("href", "/admin/users/ada")
    expect(screen.getByRole("img", { name: "Grace" })).toHaveAttribute("src", "https://example.com/grace.jpg")

    const [first] = screen.getAllByRole("checkbox", { name: gridMessages.selection.selectRow })
    assert(first, "Missing row checkbox")

    await userEvent.click(first)

    expect(first).toBeChecked()

    const all = screen.getByRole("checkbox", { name: gridMessages.selection.selectPage })

    expect(all).toBePartiallyChecked()

    await userEvent.click(all)
    for (const checkbox of screen.getAllByRole("checkbox", { name: gridMessages.selection.selectRow })) {
      expect(checkbox).toBeChecked()
    }
  })

  it("exports the users with their role, status and flags as the table names them", async () => {
    vi.mocked(downloadFile).mockReset().mockReturnValue()
    const users = [
      ada,
      adminUser({ emailVerified: false, id: "grace", name: "Grace", role: AUTH.ROLE.ADMIN, twoFactorEnabled: true }),
      Object.assign(adminUser({ id: "legacy", name: "Legacy" }), { role: "external-role" }),
    ]
    const { queryClient, user } = renderUsers({ users })
    queryClient.setQueryData(getUsersPageQuery({ pageSize: PAGINATION.PAGE_SIZE.MAX }).queryKey, {
      pendingVerification: 0,
      readAt: fixtureDate,
      rows: users,
      total: users.length,
    })
    await user.click(screen.getByRole("button", { name: gridMessages.toolbar.columns }))
    await user.click(screen.getByRole("menuitemcheckbox", { name: labels.table.headers.twoFactorEnabled }))
    await user.keyboard("{Escape}")

    await user.click(screen.getByRole("button", { name: gridMessages.toolbar.export }))

    await waitFor(() => {
      expect(downloadFile).toHaveBeenCalledOnce()
    })
    const { booleans, headers } = labels.table
    const { role } = labels.filters

    expect(vi.mocked(downloadFile).mock.calls[0]?.[0].content.replace("\uFEFF", "").split("\r\n").slice(0, 4)).toStrictEqual([
      [headers.user, headers.role, headers.status, headers.emailVerified, headers.twoFactorEnabled, headers.createdAt].join(","),
      `Ada Lovelace <ada@example.com>,${role.options.customer},${statusLabels.active},${booleans.yes},${booleans.no},2025-01-01T12:00:00.000Z`,
      `Grace <ada@example.com>,${role.options.admin},${statusLabels.pending},${booleans.no},${booleans.yes},2025-01-01T12:00:00.000Z`,
      `Legacy <ada@example.com>,external-role,${statusLabels.active},${booleans.yes},${booleans.no},2025-01-01T12:00:00.000Z`,
    ])
  })

  it("offers every action on another customer's row", async () => {
    const { user } = renderUsers()
    await openMenu({ user })

    expect(menuItems()).toStrictEqual([
      labels.actions.row.edit,
      labels.actions.row.changeRole,
      labels.actions.row.resetPassword,
      labels.actions.row.impersonate,
      labels.actions.row.ban,
      labels.actions.row.delete,
    ])
  })

  it("keeps the signed-in admin from changing their own role, banning or deleting themselves", async () => {
    const { user } = renderUsers({ signedInAs: ada.id, users: [adminUser({ role: AUTH.ROLE.ADMIN })] })
    await openMenu({ user })

    expect(menuItems()).toStrictEqual([labels.actions.row.edit, labels.actions.row.resetPassword])
  })

  it.each([
    ["an admin", adminUser({ role: AUTH.ROLE.ADMIN })],
    ["an editor", adminUser({ role: AUTH.ROLE.EDITOR })],
    ["a banned user", adminUser({ banned: true })],
  ])("does not offer to impersonate %s", async (_kind, target) => {
    const { user } = renderUsers({ users: [target] })
    await openMenu({ user })

    expect(screen.queryByRole("menuitem", { name: labels.actions.row.impersonate })).not.toBeInTheDocument()
  })
})

describe("adding a user", () => {
  it("creates the account with the chosen role and opens its profile", async () => {
    const { invalidateQueries, router, user } = renderUsers()
    const dialog = await fillNewUser(user)
    await user.click(within(dialog).getByRole("button", { name: new RegExp(labels.filters.role.options.customer, "u") }))
    await user.click(screen.getByRole("option", { name: labels.filters.role.options.admin }))
    await user.click(within(dialog).getByRole("button", { name: labels.actions.createDialog.confirm }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/admin/users/grace")
    })

    expect(create).toHaveBeenCalledWith(
      { email: "grace@example.com", name: "Grace Hopper", password: "StrongerPass1!", role: AUTH.ROLE.ADMIN },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({ queryKey: USER.QUERY_KEYS.ALL })
    expect(toast.success).toHaveBeenCalledWith(
      formattedText({ message: labels.actions.feedback.createSuccess, values: { name: "Test User" } }),
    )
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("explains invalid fields without sending anything", async () => {
    const { user } = renderUsers()
    await user.click(screen.getByRole("button", { name: labels.actions.addUser }))
    const dialog = screen.getByRole("dialog")
    await fill({ field: within(dialog).getByLabelText(labels.actions.createDialog.email), text: "not-an-email", user })
    await user.click(within(dialog).getByRole("button", { name: labels.actions.createDialog.confirm }))

    expect(within(dialog).getByLabelText(labels.actions.createDialog.email)).toHaveAttribute("aria-invalid", "true")
    expect(within(dialog).getByLabelText(labels.actions.createDialog.password)).toHaveAttribute("aria-invalid", "true")
    expect(create).not.toHaveBeenCalled()
  })

  it.each([
    ["a failure", new Error("Denied"), errorsMessages.codes.INTERNAL_ERROR],
    ["a missing permission", FORBIDDEN, errorsMessages.codes.FORBIDDEN],
  ])("reports %s and stays on the list", async (_kind, error, message) => {
    create.mockRejectedValueOnce(error)
    const { invalidateQueries, router, user } = renderUsers()
    const dialog = await fillNewUser(user)
    await user.click(within(dialog).getByRole("button", { name: labels.actions.createDialog.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(message)
    })

    expect(router.state.location.pathname).toBe(ROUTES.ADMIN.INDEX)
    expect(invalidateQueries).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog")).toBeVisible()
  })

  it("closes without sending anything when cancelled", async () => {
    const { user } = renderUsers()
    await user.click(screen.getByRole("button", { name: labels.actions.addUser }))
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: labels.actions.createDialog.cancel }))

    expect(create).not.toHaveBeenCalled()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})

describe("editing a user", () => {
  it("renames the user and refreshes the users", async () => {
    const { invalidateQueries, user } = renderUsers()
    await chooseAction({ action: labels.actions.row.edit, user })
    const dialog = screen.getByRole("dialog")

    expect(dialog).toHaveTextContent(ada.email)

    const name = within(dialog).getByLabelText(labels.actions.editDialog.name)
    await user.clear(name)
    await fill({ field: name, text: "Augusta Ada King", user })
    await user.click(within(dialog).getByRole("button", { name: labels.actions.editDialog.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.actions.feedback.editSuccess)
    })

    expect(update).toHaveBeenCalledWith({ name: "Augusta Ada King", userId: ada.id }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({ queryKey: USER.QUERY_KEYS.ALL })
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("refuses an empty name", async () => {
    const { user } = renderUsers()
    await chooseAction({ action: labels.actions.row.edit, user })
    const dialog = screen.getByRole("dialog")
    await user.clear(within(dialog).getByLabelText(labels.actions.editDialog.name))
    await user.click(within(dialog).getByRole("button", { name: labels.actions.editDialog.confirm }))

    expect(within(dialog).getByLabelText(labels.actions.editDialog.name)).toHaveAttribute("aria-invalid", "true")
    expect(update).not.toHaveBeenCalled()
  })

  it.each([
    ["a failure", new Error("Denied"), errorsMessages.codes.INTERNAL_ERROR],
    ["a missing permission", FORBIDDEN, errorsMessages.codes.FORBIDDEN],
  ])("reports %s and keeps the dialog open", async (_kind, error, message) => {
    update.mockRejectedValueOnce(error)
    const { invalidateQueries, user } = renderUsers()
    await chooseAction({ action: labels.actions.row.edit, user })
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: labels.actions.editDialog.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(message)
    })

    expect(invalidateQueries).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog")).toBeVisible()
  })

  it("closes without sending anything when cancelled", async () => {
    const { user } = renderUsers()
    await chooseAction({ action: labels.actions.row.edit, user })
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: labels.actions.editDialog.cancel }))

    expect(update).not.toHaveBeenCalled()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})

describe("changing a user's role", () => {
  it("marks the current role and grants another one", async () => {
    const { invalidateQueries, user } = renderUsers()
    await openRoles(user)

    expect(screen.getByRole("menuitemradio", { name: labels.filters.role.options.customer })).toHaveAttribute("aria-checked", "true")
    expect(screen.getByRole("menuitemradio", { name: labels.filters.role.options.customer })).toHaveAttribute("aria-disabled", "true")

    await user.click(screen.getByRole("menuitemradio", { name: labels.filters.role.options.admin }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(
        formattedText({
          message: labels.actions.feedback.roleSuccess,
          values: { name: ada.name, role: labels.filters.role.options.admin },
        }),
      )
    })

    expect(setRole).toHaveBeenCalledWith({ role: AUTH.ROLE.ADMIN, userId: ada.id }, expect.anything())
    expect(invalidateQueries.mock.calls).toStrictEqual([[{ queryKey: USER.QUERY_KEYS.ALL }], [{ queryKey: SESSION.QUERY_KEYS.USER }]])
  })

  it.each([
    ["a failure", new Error("Denied"), errorsMessages.codes.INTERNAL_ERROR],
    ["a missing permission", FORBIDDEN, errorsMessages.codes.FORBIDDEN],
  ])("reports %s without reporting success", async (_kind, error, message) => {
    setRole.mockRejectedValueOnce(error)
    const { invalidateQueries, user } = renderUsers()
    await openRoles(user)
    await user.click(screen.getByRole("menuitemradio", { name: labels.filters.role.options.admin }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(message)
    })

    expect(toast.success).not.toHaveBeenCalled()
    expect(invalidateQueries).not.toHaveBeenCalled()
  })
})

describe("impersonating a user", () => {
  it("signs in as the user, drops the admin's cached data and opens their workspace", async () => {
    const pending = Promise.withResolvers<void>()
    impersonate.mockReturnValueOnce(pending.promise)
    const { queryClient, router, user } = renderUsers()
    await chooseAction({ action: labels.actions.row.impersonate, user })

    expect(screen.getByRole("button", { name: menuLabel(ada.name) })).toHaveAttribute("data-pending", "true")

    await act(async () => {
      pending.resolve()
      await pending.promise
    })
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(
        formattedText({ message: labels.actions.feedback.impersonateSuccess, values: { name: ada.name } }),
      )
    })

    expect(router.state.location.pathname).toBe(ROUTES.APP.INDEX)
    expect(impersonate).toHaveBeenCalledWith({ userId: ada.id }, expect.anything())
    expect(removeUserDataMock).toHaveBeenCalledExactlyOnceWith(queryClient)
  })

  it.each([
    ["a failure", new Error("Denied"), errorsMessages.codes.INTERNAL_ERROR],
    ["a missing permission", FORBIDDEN, errorsMessages.codes.FORBIDDEN],
  ])("reports %s and stays signed in as the admin", async (_kind, error, message) => {
    impersonate.mockRejectedValueOnce(error)
    const { router, user } = renderUsers()
    await chooseAction({ action: labels.actions.row.impersonate, user })

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(message)
    })

    expect(removeUserDataMock).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe(ROUTES.ADMIN.INDEX)
  })
})

describe("banning a user", () => {
  it("bans only after confirmation and reloads the user with the sessions the ban ended", async () => {
    const { invalidateQueries, user } = renderUsers()
    await chooseAction({ action: labels.actions.row.ban, user })
    const dialog = screen.getByRole("alertdialog")

    expect(dialog).toHaveTextContent(ada.name)
    expect(ban).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole("button", { name: labels.actions.banDialog.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.actions.feedback.banSuccess)
    })

    expect(ban).toHaveBeenCalledWith({ userId: ada.id }, expect.anything())
    expect(invalidateQueries.mock.calls).toStrictEqual([[{ queryKey: USER.QUERY_KEYS.ALL }], [{ queryKey: SESSION.QUERY_KEYS.USER }]])
  })

  it("leaves the user alone when the ban is cancelled", async () => {
    const { user } = renderUsers()
    await chooseAction({ action: labels.actions.row.ban, user })
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: labels.actions.banDialog.cancel }))

    expect(ban).not.toHaveBeenCalled()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  it.each([
    ["a failure", new Error("Denied"), errorsMessages.codes.INTERNAL_ERROR],
    ["a missing permission", FORBIDDEN, errorsMessages.codes.FORBIDDEN],
  ])("reports %s without reporting success", async (_kind, error, message) => {
    ban.mockRejectedValueOnce(error)
    const { invalidateQueries, user } = renderUsers()
    await chooseAction({ action: labels.actions.row.ban, user })
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: labels.actions.banDialog.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(message)
    })

    expect(toast.success).not.toHaveBeenCalled()
    expect(invalidateQueries).not.toHaveBeenCalled()
  })

  it("unbans a banned user straight away", async () => {
    const { invalidateQueries, user } = renderUsers({ users: [adminUser({ banned: true })] })
    await chooseAction({ action: labels.actions.row.unban, user })

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.actions.feedback.unbanSuccess)
    })

    expect(unban).toHaveBeenCalledWith({ userId: ada.id }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({ queryKey: USER.QUERY_KEYS.ALL })
  })

  it("reports a failed unban", async () => {
    unban.mockRejectedValueOnce(FORBIDDEN)
    const { user } = renderUsers({ users: [adminUser({ banned: true })] })
    await chooseAction({ action: labels.actions.row.unban, user })

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.FORBIDDEN)
    })

    expect(toast.success).not.toHaveBeenCalled()
  })
})

describe("deleting a user", () => {
  it("requires confirmation to delete, disables confirmation while saving and stays on the list", async () => {
    const pending = Promise.withResolvers<{ success: boolean }>()
    remove.mockReturnValueOnce(pending.promise)
    const { invalidateQueries, router, user } = renderUsers()
    await chooseAction({ action: labels.actions.row.delete, user })
    const dialog = screen.getByRole("alertdialog")

    expect(dialog).toHaveTextContent(ada.name)
    expect(remove).not.toHaveBeenCalled()

    const confirmation = within(dialog).getByRole("button", { name: labels.actions.deleteDialog.confirm })
    await user.click(confirmation)
    await waitFor(() => {
      expect(confirmation).toBeDisabled()
    })
    await act(async () => {
      pending.resolve({ success: true })
      await pending.promise
    })
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.actions.feedback.deleteSuccess)
    })

    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({ queryKey: USER.QUERY_KEYS.ALL })
    expect(router.state.location.pathname).toBe(ROUTES.ADMIN.INDEX)
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  it.each([
    ["a failure", new Error("Denied"), errorsMessages.codes.INTERNAL_ERROR],
    ["a missing permission", FORBIDDEN, errorsMessages.codes.FORBIDDEN],
  ])("reports %s and preserves the user", async (_kind, error, message) => {
    remove.mockRejectedValueOnce(error)
    const { user } = renderUsers()
    await chooseAction({ action: labels.actions.row.delete, user })
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: labels.actions.deleteDialog.confirm }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(message)
    })

    expect(toast.success).not.toHaveBeenCalled()
    expect(screen.getByText(ada.name)).toBeInTheDocument()
  })
})

const submitPasswordReset = async (
  settle: (pending: PromiseWithResolvers<{ status: boolean }>) => void,
): Promise<ReturnType<typeof renderUsers>> => {
  const pending = Promise.withResolvers<{ status: boolean }>()
  resetPassword.mockReturnValueOnce(pending.promise)
  const rendered = renderUsers()
  await chooseAction({ action: labels.actions.row.resetPassword, user: rendered.user })
  const dialog = screen.getByRole("dialog")
  const input = within(dialog).getByLabelText(labels.actions.resetPasswordDialog.password)
  await fill({ field: input, text: "StrongerPass1!", user: rendered.user })
  const submit = within(dialog).getByRole("button", { name: labels.actions.resetPasswordDialog.confirm })
  await rendered.user.click(submit)
  await waitFor(() => {
    expect(submit).toHaveAttribute("aria-disabled", "true")
  })

  expect(resetPassword).toHaveBeenCalledWith({ newPassword: "StrongerPass1!", userId: ada.id }, expect.anything())

  await act(async () => {
    settle(pending)
    await Promise.allSettled([pending.promise])
  })

  return rendered
}

describe("resetting a password", () => {
  it("cancels a password reset without sending a request", async () => {
    const { user } = renderUsers()
    await chooseAction({ action: labels.actions.row.resetPassword, user })
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: labels.actions.resetPasswordDialog.cancel }))

    expect(resetPassword).not.toHaveBeenCalled()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("submits a validated password reset and reports a refusal", async () => {
    const { invalidateQueries } = await submitPasswordReset((pending) => {
      pending.reject(FORBIDDEN)
    })

    expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.FORBIDDEN)
    expect(invalidateQueries).not.toHaveBeenCalled()
  })

  it("submits a validated password reset and reports its success", async () => {
    const { invalidateQueries } = await submitPasswordReset((pending) => {
      pending.resolve({ status: true })
    })

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.actions.feedback.resetPasswordSuccess)
    })

    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({ queryKey: USER.QUERY_KEYS.ALL })
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})

describe("server user pagination", () => {
  it("requests another server page and resets to page one when sorting changes", async () => {
    const queryClient = adminQueryClient()
    const firstPage = Array.from({ length: 10 }, (_, index) => adminUser({ id: `first-${index}`, name: `Member ${index}` }))
    queryClient.setQueryData(getUsersPageQuery().queryKey, { pendingVerification: 0, readAt: fixtureDate, rows: firstPage, total: 11 })
    queryClient.setQueryData(getUsersPageQuery({ pageIndex: 1 }).queryKey, {
      pendingVerification: 0,
      readAt: fixtureDate,
      rows: [adminUser({ name: "Last member" })],
      total: 11,
    })
    for (const desc of [false, true]) {
      queryClient.setQueryData(getUsersPageQuery({ sorting: [{ desc, id: "user" }] }).queryKey, {
        pendingVerification: 0,
        readAt: fixtureDate,
        rows: [adminUser({ name: "Sorted member" })],
        total: 11,
      })
    }

    const Page = present(UsersRoute.options.component)

    renderAdmin({ queryClient, ui: <Page /> })
    await userEvent.click(screen.getByRole("button", { name: "Next page" }))

    await expect(screen.findByText("Last member")).resolves.toBeVisible()

    await userEvent.click(screen.getByRole("button", { name: labels.table.headers.user }))

    await expect(screen.findByText("Sorted member")).resolves.toBeVisible()
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled()
  })
})
