import { screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"
import { SESSION } from "~/src/modules/session/session.constants"
import { userSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { revokeUserSessionMutation } from "~/src/modules/session/use-cases/revoke-user-session"
import { revokeUserSessionsMutation } from "~/src/modules/session/use-cases/revoke-user-sessions"
import { deleteUserMutation } from "~/src/modules/user/use-cases/delete-user"
import { userQuery } from "~/src/modules/user/use-cases/get-user"
import { USER } from "~/src/modules/user/user.constants"

import { present } from "~/src/lib/testing/lib/present"

import { adminUser } from "~/src/presentation/components/custom/admin/__test__/fixtures/auth"
import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"
import {
  PROFILE_USER,
  profileCard,
  renderUserProfile,
} from "~/src/presentation/components/custom/admin/users/__test__/fixtures/user-profile"

import authSecurityMessages from "~/messages/en-US/auth.security.json"
import statusLabels from "~/messages/en-US/components.custom.user-status-badge.json"
import errorsMessages from "~/messages/en-US/errors.json"
import navigationMessages from "~/messages/en-US/navigation.auth.json"
import labels from "~/messages/en-US/pages.admin.users.json"
import { ROUTES } from "~/src/routes"

const sessionLabels = labels.profile.sessions
const FORBIDDEN = new AppError(ERROR_CODES.FORBIDDEN)
const SESSIONS_READ_AT = new Date("2025-01-01T12:05:00Z")

const LAPTOP = {
  country: null,
  createdAt: fixtureDate,
  expiresAt: new Date("2025-01-08T12:00:00Z"),
  id: "laptop-session",
  impersonatedBy: null,
  ipAddress: "192.0.2.1",
  updatedAt: fixtureDate,
  userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) Firefox/140.0",
  userId: PROFILE_USER.id,
}

const SESSIONS = [
  LAPTOP,
  { ...LAPTOP, id: "phone-session", ipAddress: "", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" },
  { ...LAPTOP, id: "unknown-session", ipAddress: "", userAgent: "" },
]

const renderProfile = (user: Partial<typeof PROFILE_USER> = {}) =>
  renderUserProfile((queryClient) => {
    queryClient.setQueryData(userQuery({ userId: PROFILE_USER.id }).queryKey, { ...PROFILE_USER, ...user })
    queryClient.setQueryData(userSessionsQuery({ userId: PROFILE_USER.id }).queryKey, SESSIONS, {
      updatedAt: SESSIONS_READ_AT.getTime(),
    })
  })

const sessionRow = (device: string): HTMLElement => present(screen.getByText(device).closest("li"))

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(revokeUserSessionMutation, "mutationFn").mockResolvedValue({ success: true })
  vi.spyOn(revokeUserSessionsMutation, "mutationFn").mockResolvedValue({ success: true })
  vi.spyOn(deleteUserMutation, "mutationFn").mockResolvedValue({ success: true })
})

describe("user profile", () => {
  it("keeps the tab of all users selected", async () => {
    await renderProfile()

    expect(screen.getByRole("tab", { name: navigationMessages.userTabs.allUsers })).toHaveAttribute("aria-selected", "true")
  })

  it("shows who the user is, how their account is set up and where they are signed in", async () => {
    await renderProfile({ emailVerified: false, twoFactorEnabled: true })

    expect(screen.getByRole("heading", { level: 2, name: PROFILE_USER.name })).toBeVisible()
    expect(screen.getByText(PROFILE_USER.email)).toBeVisible()

    const details = within(profileCard(labels.profile.details))

    expect(details.getByText(labels.table.headers.role).nextElementSibling).toHaveTextContent(labels.filters.role.options.customer)
    expect(details.getByText(labels.table.headers.status).nextElementSibling).toHaveTextContent(statusLabels.pending)
    expect(details.getByText(labels.table.headers.emailVerified).nextElementSibling).toHaveTextContent(labels.table.booleans.no)
    expect(details.getByText(labels.table.headers.twoFactorEnabled).nextElementSibling).toHaveTextContent(labels.table.booleans.yes)
    expect(details.getByText(labels.table.headers.timezone).nextElementSibling).toHaveTextContent("Europe/Warsaw")
    expect(details.getByText(labels.table.headers.createdAt).nextElementSibling).toHaveTextContent("Jan 1, 2025")
    expect(screen.getByText(formattedText({ message: sessionLabels.description, values: { name: PROFILE_USER.name } }))).toBeVisible()
    expect(sessionRow("Firefox on macOS")).toHaveTextContent("Jan 1, 2025")
    expect(sessionRow("iOS")).toBeVisible()
    expect(sessionRow(authSecurityMessages.sessions.unknownDevice)).toBeVisible()
    expect(
      screen.getByRole("button", { name: formattedText({ message: labels.actions.row.menu, values: { name: PROFILE_USER.name } }) }),
    ).toBeVisible()
  })

  it("shows the user's picture when they have one", async () => {
    await renderProfile({ image: "https://example.com/ada.png" })

    expect(screen.getByRole("img", { name: PROFILE_USER.name })).toHaveAttribute("src", "https://example.com/ada.png")
  })

  it("prints a role it does not know as it is stored", async () => {
    await renderProfile(Object.assign(adminUser(), { role: "external-role" }))

    expect(screen.getByText("external-role")).toBeVisible()
  })

  it("tells how long ago each session was active when the sessions were read", async () => {
    await renderProfile()

    expect(
      within(sessionRow(authSecurityMessages.sessions.unknownDevice)).getByText("Signed in Jan 1, 2025 · active 5 minutes ago"),
    ).toBeVisible()
  })

  it("says when the user has no session and offers nothing to revoke", async () => {
    await renderUserProfile()

    expect(screen.getByText(sessionLabels.empty)).toBeVisible()
    expect(screen.getByRole("button", { name: sessionLabels.revokeAll })).toBeDisabled()
  })
})

describe("revoking sessions", () => {
  it("revokes one session and refreshes the user's sessions", async () => {
    const { invalidateQueries, user } = await renderProfile()
    await user.click(within(sessionRow(authSecurityMessages.sessions.unknownDevice)).getByRole("button", { name: sessionLabels.revoke }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(sessionLabels.feedback.revokeSuccess)
    })

    expect(revokeUserSessionMutation.mutationFn).toHaveBeenCalledWith({ sessionId: "unknown-session" }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({ queryKey: SESSION.QUERY_KEYS.USER })
  })

  it.each([
    ["a failure", new Error("Denied"), errorsMessages.codes.INTERNAL_ERROR],
    ["a missing permission", FORBIDDEN, errorsMessages.codes.FORBIDDEN],
  ])("reports %s when revoking one session", async (_kind, error, message) => {
    vi.spyOn(revokeUserSessionMutation, "mutationFn").mockRejectedValue(error)
    const { invalidateQueries, user } = await renderProfile()
    await user.click(within(sessionRow(authSecurityMessages.sessions.unknownDevice)).getByRole("button", { name: sessionLabels.revoke }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(message)
    })

    expect(invalidateQueries).not.toHaveBeenCalledWith({ queryKey: SESSION.QUERY_KEYS.USER })
  })

  it("signs the user out everywhere only after confirmation", async () => {
    const { invalidateQueries, user } = await renderProfile()
    await user.click(screen.getByRole("button", { name: sessionLabels.revokeAll }))
    const dialog = screen.getByRole("alertdialog")

    expect(dialog).toHaveTextContent(
      formattedText({ message: sessionLabels.revokeAllDialog.description, values: { name: PROFILE_USER.name } }),
    )
    expect(revokeUserSessionsMutation.mutationFn).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole("button", { name: sessionLabels.revokeAllDialog.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(
        formattedText({ message: sessionLabels.feedback.revokeAllSuccess, values: { name: PROFILE_USER.name } }),
      )
    })

    expect(revokeUserSessionsMutation.mutationFn).toHaveBeenCalledWith({ userId: PROFILE_USER.id }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({ queryKey: SESSION.QUERY_KEYS.USER })
  })

  it("keeps every session when the confirmation is cancelled", async () => {
    const { user } = await renderProfile()
    await user.click(screen.getByRole("button", { name: sessionLabels.revokeAll }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: sessionLabels.revokeAllDialog.cancel }))

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    expect(revokeUserSessionsMutation.mutationFn).not.toHaveBeenCalled()
  })

  it.each([
    ["a failure", new Error("Denied"), errorsMessages.codes.INTERNAL_ERROR],
    ["a missing permission", FORBIDDEN, errorsMessages.codes.FORBIDDEN],
  ])("reports %s when revoking every session", async (_kind, error, message) => {
    vi.spyOn(revokeUserSessionsMutation, "mutationFn").mockRejectedValue(error)
    const { invalidateQueries, user } = await renderProfile()
    await user.click(screen.getByRole("button", { name: sessionLabels.revokeAll }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: sessionLabels.revokeAllDialog.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(message)
    })

    expect(toast.success).not.toHaveBeenCalled()
    expect(invalidateQueries).not.toHaveBeenCalledWith({ queryKey: SESSION.QUERY_KEYS.USER })
  })
})

describe("deleting from the profile", () => {
  it("returns to the users list once the user is gone", async () => {
    const { invalidateQueries, router, user } = await renderProfile()
    await user.click(
      screen.getByRole("button", { name: formattedText({ message: labels.actions.row.menu, values: { name: PROFILE_USER.name } }) }),
    )
    await user.click(screen.getByRole("menuitem", { name: labels.actions.row.delete }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: labels.actions.deleteDialog.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.actions.feedback.deleteSuccess)
    })

    expect(router.state.location.pathname).toBe(ROUTES.ADMIN.USERS.ALL)
    expect(deleteUserMutation.mutationFn).toHaveBeenCalledWith({ userId: PROFILE_USER.id }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: USER.QUERY_KEYS.ALL })
  })
})
