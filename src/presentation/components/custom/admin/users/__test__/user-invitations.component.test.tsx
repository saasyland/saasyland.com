import { screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { createTranslator } from "use-intl"
import { assert, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"
import { getLocaleName } from "~/src/modules/_core/utils/locale"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { createInvitationMutation } from "~/src/modules/invitation/use-cases/create-invitation"
import { invitationsQuery } from "~/src/modules/invitation/use-cases/list-invitations"
import { resendInvitationMutation } from "~/src/modules/invitation/use-cases/resend-invitation"
import { revokeInvitationMutation } from "~/src/modules/invitation/use-cases/revoke-invitation"

import { downloadFile } from "~/src/lib/files/download"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import { adminInvitation } from "~/src/presentation/components/custom/admin/users/__test__/fixtures/team"

import authValidationMessages from "~/messages/en-US/auth.validations.json"
import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import errorsMessages from "~/messages/en-US/errors.json"
import navigationAuthMessages from "~/messages/en-US/navigation.auth.json"
import navigationTeamMessages from "~/messages/en-US/navigation.team.json"
import labels from "~/messages/en-US/pages.admin.users.invitations.json"
import usersMessages from "~/messages/en-US/pages.admin.users.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/lib/files/download"), { spy: true })

const roleLabels = usersMessages.filters.role.options
const t = createTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, messages: labels })
const GRACE = adminInvitation()
const LINUS = adminInvitation({
  email: "linus@example.com",
  id: "invitation-linus",
  invitedBy: null,
  role: AUTH.ROLE.ADMIN,
  status: INVITATION.STATUS.EXPIRED,
})

type User = ReturnType<typeof userEvent.setup>

const renderInvitations = async (rows: Invitation["open"][] = [GRACE]) => {
  const page = await renderPage({
    account: { role: AUTH.ROLE.ADMIN, timezone: I18N.DEFAULT_TIMEZONE },
    path: ROUTES.ADMIN.USERS.INVITATIONS,

    seed: (queryClient) => {
      queryClient.setQueryData(invitationsQuery.queryKey, rows)
    },
  })
  const invalidateQueries = vi.spyOn(page.queryClient, "invalidateQueries").mockResolvedValue()

  return { ...page, invalidateQueries }
}

const openInviteDialog = async (user: User): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: labels.invite }))

  return screen.getByRole("dialog")
}

const choose = async ({ field, option, user }: { readonly field: string; readonly option: string; readonly user: User }): Promise<void> => {
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: new RegExp(field, "u") }))
  await user.click(screen.getByRole("option", { name: option }))
}

const fillInvitation = async (user: User): Promise<HTMLElement> => {
  const dialog = await openInviteDialog(user)
  await user.click(within(dialog).getByLabelText(labels.dialog.email))
  await user.paste(LINUS.email)

  return dialog
}

const confirmRevoke = async (user: User): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: t("menu", { email: GRACE.email }) }))
  await user.click(screen.getByRole("menuitem", { name: t("revokeLabel", { email: GRACE.email }) }))

  return screen.getByRole("alertdialog")
}

beforeEach(() => {
  vi.spyOn(createInvitationMutation, "mutationFn").mockResolvedValue({ email: LINUS.email })
  vi.spyOn(resendInvitationMutation, "mutationFn").mockResolvedValue({ email: GRACE.email })
  vi.spyOn(revokeInvitationMutation, "mutationFn").mockResolvedValue({ email: GRACE.email })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("open invitations", () => {
  it("selects its tab and puts the invite button above the list", async () => {
    await renderInvitations()

    expect(screen.getByRole("tab", { name: navigationTeamMessages.userTabs.invitations })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("tab", { name: navigationAuthMessages.userTabs.allUsers })).toHaveAttribute("aria-selected", "false")
    expect(screen.getByRole("button", { name: labels.invite })).toBeVisible()
    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
    expect(screen.getByText(labels.description)).toBeVisible()
  })

  it("shows each invitation's address, role, state, inviter and dates", async () => {
    await renderInvitations([GRACE, LINUS])

    const [header, pending, expired] = within(screen.getByRole("table")).getAllByRole("row")
    assert(header, "Missing invitation rows")
    assert(pending, "Missing invitation rows")
    assert(expired, "Missing invitation rows")

    for (const heading of Object.values(labels.table)) {
      expect(header).toHaveTextContent(heading)
    }

    expect(pending).toHaveTextContent(GRACE.email)
    expect(within(pending).getByText(roleLabels.customer)).toBeVisible()
    expect(within(pending).getByText(labels.status.pending)).toBeVisible()
    expect(within(pending).getByText("Ada Lovelace")).toBeVisible()
    expect(within(pending).getByText("Jan 1, 2025")).toHaveAttribute("title", "Jan 1, 2025, 12:00 PM UTC")
    expect(within(pending).getByText("Jan 8, 2025")).toHaveAttribute("title", "Jan 8, 2025, 12:00 PM UTC")
    expect(within(pending).getByText(GRACE.email)).toHaveAttribute("title", GRACE.email)
    expect(within(expired).getByText(roleLabels.admin)).toBeVisible()
    expect(within(expired).getByText(labels.status.expired)).toBeVisible()
    expect(within(expired).getByText(labels.deletedInviter)).toBeVisible()
  })

  it("says nobody is waiting for an invitation when none is open", async () => {
    await renderInvitations([])

    expect(screen.getByRole("status")).toHaveTextContent(labels.empty)
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(1)
  })

  it("exports the invitations with their role, status and inviter as the grid names them", async () => {
    vi.mocked(downloadFile).mockReturnValue()
    const { user } = await renderInvitations([GRACE, LINUS])

    await user.click(screen.getByRole("button", { name: gridMessages.toolbar.export }))

    await waitFor(() => {
      expect(downloadFile).toHaveBeenCalledOnce()
    })
    const [, first, second] = present(vi.mocked(downloadFile).mock.calls[0]?.[0].content.split("\r\n"))

    expect(first).toContain(`grace@example.com,${roleLabels.customer},${labels.status.pending},Ada Lovelace,`)
    expect(second).toContain(`linus@example.com,${roleLabels.admin},${labels.status.expired},${labels.deletedInviter},`)
  })
})

describe("inviting a user", () => {
  it("sends the invitation with the chosen role and language, then closes and refreshes the list", async () => {
    const { invalidateQueries, user } = await renderInvitations()
    const dialog = await fillInvitation(user)

    expect(dialog).toHaveTextContent(matchedText(t("dialog.description", { days: INVITATION.LIFETIME_DAYS })))

    await choose({ field: labels.dialog.role, option: roleLabels.admin, user })
    await choose({ field: labels.dialog.language, option: getLocaleName(I18N.SUPPORTED_LOCALE.PL_PL), user })
    await user.click(within(dialog).getByRole("button", { name: labels.dialog.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(t("feedback.sent", { email: LINUS.email }))
    })

    expect(createInvitationMutation.mutationFn).toHaveBeenCalledWith(
      { email: LINUS.email, locale: I18N.SUPPORTED_LOCALE.PL_PL, role: AUTH.ROLE.ADMIN },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({ queryKey: INVITATION.QUERY_KEYS.ALL })
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("invites a customer in the admin's own language unless told otherwise", async () => {
    const { user } = await renderInvitations()
    const dialog = await fillInvitation(user)
    await user.click(within(dialog).getByRole("button", { name: labels.dialog.confirm }))

    await waitFor(() => {
      expect(createInvitationMutation.mutationFn).toHaveBeenCalledWith(
        { email: LINUS.email, locale: I18N.DEFAULT_LOCALE, role: AUTH.ROLE.CUSTOMER },
        expect.anything(),
      )
    })
  })

  it("explains an invalid address without sending anything", async () => {
    const { user } = await renderInvitations()
    const dialog = await openInviteDialog(user)
    const email = within(dialog).getByLabelText(labels.dialog.email)
    await user.click(email)
    await user.paste("not-an-email")
    await user.click(within(dialog).getByRole("button", { name: labels.dialog.confirm }))

    expect(email).toHaveAttribute("aria-invalid", "true")
    expect(within(dialog).getByText(authValidationMessages.emailInvalid)).toBeVisible()
    expect(createInvitationMutation.mutationFn).not.toHaveBeenCalled()
  })

  it.each([
    ["an address that already has an account or an invitation", new AppError(ERROR_CODES.CONFLICT), labels.feedback.conflict],
    ["a failure", new Error("Denied"), errorsMessages.codes.INTERNAL_ERROR],
    ["a missing permission", new AppError(ERROR_CODES.FORBIDDEN), errorsMessages.codes.FORBIDDEN],
  ])("reports %s and keeps the dialog open", async (_kind, error, message) => {
    vi.spyOn(createInvitationMutation, "mutationFn").mockRejectedValue(error)
    const { invalidateQueries, user } = await renderInvitations()
    const dialog = await fillInvitation(user)
    await user.click(within(dialog).getByRole("button", { name: labels.dialog.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(message)
    })

    expect(toast.success).not.toHaveBeenCalled()
    expect(invalidateQueries).not.toHaveBeenCalledWith({ queryKey: INVITATION.QUERY_KEYS.ALL })
    expect(screen.getByRole("dialog")).toBeVisible()
  })

  it("closes without sending anything when cancelled", async () => {
    const { user } = await renderInvitations()
    const dialog = await fillInvitation(user)
    await user.click(within(dialog).getByRole("button", { name: labels.dialog.cancel }))

    expect(createInvitationMutation.mutationFn).not.toHaveBeenCalled()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})

describe("resending an invitation", () => {
  it("sends a new link and refreshes the list", async () => {
    const { invalidateQueries, user } = await renderInvitations()
    await user.click(screen.getByRole("button", { name: t("menu", { email: GRACE.email }) }))
    await user.click(screen.getByRole("menuitem", { name: t("resendLabel", { email: GRACE.email }) }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(t("feedback.resent", { email: GRACE.email }))
    })

    expect(resendInvitationMutation.mutationFn).toHaveBeenCalledWith({ id: GRACE.id }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({ queryKey: INVITATION.QUERY_KEYS.ALL })
  })

  it("reports a failed resend without reporting success", async () => {
    vi.spyOn(resendInvitationMutation, "mutationFn").mockRejectedValue(new AppError(ERROR_CODES.TOO_MANY_REQUESTS))
    const { invalidateQueries, user } = await renderInvitations()
    await user.click(screen.getByRole("button", { name: t("menu", { email: GRACE.email }) }))
    await user.click(screen.getByRole("menuitem", { name: t("resendLabel", { email: GRACE.email }) }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.TOO_MANY_REQUESTS)
    })

    expect(toast.success).not.toHaveBeenCalled()
    expect(invalidateQueries).not.toHaveBeenCalled()
  })
})

describe("revoking an invitation", () => {
  it("revokes only after confirmation and refreshes the list", async () => {
    const { invalidateQueries, user } = await renderInvitations()
    const dialog = await confirmRevoke(user)

    expect(dialog).toHaveTextContent(t("revokeDialog.description", { email: GRACE.email }))
    expect(revokeInvitationMutation.mutationFn).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole("button", { name: labels.revokeDialog.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(t("feedback.revoked", { email: GRACE.email }))
    })

    expect(revokeInvitationMutation.mutationFn).toHaveBeenCalledWith({ id: GRACE.id }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({ queryKey: INVITATION.QUERY_KEYS.ALL })
  })

  it("keeps the invitation when the admin changes their mind", async () => {
    const { user } = await renderInvitations()
    const dialog = await confirmRevoke(user)
    await user.click(within(dialog).getByRole("button", { name: labels.revokeDialog.cancel }))

    expect(revokeInvitationMutation.mutationFn).not.toHaveBeenCalled()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  it("reports a failed revoke without reporting success", async () => {
    vi.spyOn(revokeInvitationMutation, "mutationFn").mockRejectedValue(new AppError(ERROR_CODES.NOT_FOUND))
    const { invalidateQueries, user } = await renderInvitations()
    const dialog = await confirmRevoke(user)
    await user.click(within(dialog).getByRole("button", { name: labels.revokeDialog.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.NOT_FOUND)
    })

    expect(toast.success).not.toHaveBeenCalled()
    expect(invalidateQueries).not.toHaveBeenCalled()
  })
})
