import { act, screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"
import { LICENSE } from "~/src/modules/license/license.constants"
import { userLicenseQuery } from "~/src/modules/license/use-cases/get-user-license"
import { resendPurchaseConfirmationMutation } from "~/src/modules/license/use-cases/resend-purchase-confirmation"
import { revokeUserLicenseMutation } from "~/src/modules/license/use-cases/revoke-user-license"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { userLicense } from "~/src/presentation/components/custom/admin/license/__test__/fixtures/user-license"
import { PROFILE_USER, renderUserProfile } from "~/src/presentation/components/custom/admin/users/__test__/fixtures/user-profile"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import errorsMessages from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.users.license.json"

const { actions } = labels
const { email } = PROFILE_USER

const renderLicense = (license = userLicense()) =>
  renderUserProfile((queryClient) => {
    queryClient.setQueryData(userLicenseQuery({ userId: PROFILE_USER.id }).queryKey, { license })
  })

const openRevoke = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: actions.revoke }))

  return screen.findByRole("alertdialog", { name: actions.revokeDialog.title })
}

beforeEach(() => {
  vi.spyOn(resendPurchaseConfirmationMutation, "mutationFn").mockResolvedValue({ email })
  vi.spyOn(revokeUserLicenseMutation, "mutationFn").mockResolvedValue({ email })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("the admin's licence actions", () => {
  it("sends the purchase confirmation again and says where it went", async () => {
    const { user } = await renderLicense()

    await user.click(screen.getByRole("button", { name: actions.resend }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(formattedText({ message: actions.resent, values: { email } }))
    })

    expect(resendPurchaseConfirmationMutation.mutationFn).toHaveBeenCalledExactlyOnceWith({ userId: PROFILE_USER.id }, expect.anything())
  })

  it("revokes the licence once the admin confirms, names the tier and refreshes the card", async () => {
    const { invalidateQueries, user } = await renderLicense()

    const dialog = await openRevoke(user)

    expect(
      within(dialog).getByText(
        formattedText({ message: actions.revokeDialog.description, values: { tier: pricingMessages.tiers.complete.name } }),
      ),
    ).toBeVisible()

    await user.click(within(dialog).getByRole("button", { name: actions.revokeDialog.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(formattedText({ message: actions.revoked, values: { email } }))
    })

    expect(revokeUserLicenseMutation.mutationFn).toHaveBeenCalledExactlyOnceWith({ userId: PROFILE_USER.id }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: LICENSE.QUERY_KEYS.ALL })
  })

  it("keeps the licence when the admin cancels", async () => {
    const { user } = await renderLicense()

    const dialog = await openRevoke(user)
    await user.click(within(dialog).getByRole("button", { name: actions.revokeDialog.cancel }))

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull()
    })

    expect(revokeUserLicenseMutation.mutationFn).not.toHaveBeenCalled()
  })

  it("shows the error when either action fails", async () => {
    vi.spyOn(resendPurchaseConfirmationMutation, "mutationFn").mockRejectedValue(new AppError(ERROR_CODES.NOT_FOUND))
    vi.spyOn(revokeUserLicenseMutation, "mutationFn").mockRejectedValue(new AppError(ERROR_CODES.INTERNAL_ERROR))
    const { user } = await renderLicense()

    await user.click(screen.getByRole("button", { name: actions.resend }))
    const dialog = await openRevoke(user)
    await user.click(within(dialog).getByRole("button", { name: actions.revokeDialog.confirm }))

    await waitFor(() => {
      expect(vi.mocked(toast.error).mock.calls).toStrictEqual([[errorsMessages.codes.NOT_FOUND], [errorsMessages.codes.INTERNAL_ERROR]])
    })

    expect(toast.success).not.toHaveBeenCalled()
  })

  it("offers no action when the licence is no longer active", async () => {
    await renderLicense(userLicense({ status: LICENSE.STATUS.REVOKED }))

    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
    expect(screen.queryByRole("button", { name: actions.resend })).toBeNull()
    expect(screen.queryByRole("button", { name: actions.revoke })).toBeNull()
  })

  it("takes the actions away once the admin's role may not change licences", async () => {
    const { queryClient } = await renderLicense()

    act(() => {
      queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: AUTH.ROLE.EDITOR }))
    })

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: actions.resend })).toBeNull()
    })

    expect(screen.queryByRole("button", { name: actions.revoke })).toBeNull()
    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
  })
})
