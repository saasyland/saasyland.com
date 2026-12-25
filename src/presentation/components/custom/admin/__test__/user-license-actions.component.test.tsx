import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { AppError } from "~/src/modules/_core/utils/errors"
import {
  LICENSE_MUTATION_KEYS,
  LICENSE_QUERY_KEYS,
  LICENSE_STATUS,
  LICENSE_TIER,
  REFUND_ELIGIBILITY,
} from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { userActivationsQuery } from "~/src/modules/license/use-cases/get-user-activations"
import { userLicenseQuery } from "~/src/modules/license/use-cases/get-user-license"
import type { resendPurchaseConfirmationMutation } from "~/src/modules/license/use-cases/resend-purchase-confirmation"
import type { revokeUserLicenseMutation } from "~/src/modules/license/use-cases/revoke-user-license"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { adminQueryClient, renderAdminRoute } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UserLicense } from "~/src/presentation/components/custom/admin/users/user-license"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import errorsMessages from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.users.license.json"
import { ROUTES } from "~/src/routes"

const mutations = vi.hoisted(() => ({
  resend: vi.fn<NonNullable<typeof resendPurchaseConfirmationMutation.mutationFn>>(),
  revoke: vi.fn<NonNullable<typeof revokeUserLicenseMutation.mutationFn>>(),
}))

vi.mock(import("~/src/modules/license/use-cases/resend-purchase-confirmation"), () => ({
  resendPurchaseConfirmationMutation: { mutationFn: mutations.resend, mutationKey: LICENSE_MUTATION_KEYS.RESEND_CONFIRMATION },
}))

vi.mock(import("~/src/modules/license/use-cases/revoke-user-license"), () => ({
  revokeUserLicenseMutation: { mutationFn: mutations.revoke, mutationKey: LICENSE_MUTATION_KEYS.REVOKE },
}))

const USER_ID = "grace"
const EMAIL = "grace@example.test"
const PURCHASED_AT = new Date("2026-11-10T09:30:00.000Z")
const { actions: copy } = labels

const licence = (status: License["select"]["status"] = LICENSE_STATUS.ACTIVE): NonNullable<License["userLicense"]> => ({
  activatedAt: null,
  deliveredAt: null,
  lessonOpenedAt: null,
  openedLessonId: null,
  purchaseCreatedAt: PURCHASED_AT,
  refund: { kind: REFUND_ELIGIBILITY.REFUNDABLE, until: PURCHASED_AT },
  status,
  tier: LICENSE_TIER.AGENCY,
  withdrawalConsentAt: PURCHASED_AT,
})

const renderCard = async ({ license, role = ROLE_CODES.ADMIN }: { readonly license: License["userLicense"]; readonly role?: string }) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role }))
  queryClient.setQueryData(userLicenseQuery({ userId: USER_ID }).queryKey, { license })
  queryClient.setQueryData(userActivationsQuery({ userIds: [USER_ID] }).queryKey, {
    machines: [{ outcome: READ_OUTCOME.NONE, userId: USER_ID }],
  })
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  await renderAdminRoute({
    Page: UserLicense,
    path: `${ROUTES.ADMIN.USERS.INDEX}/$userId`,
    queryClient,
    url: `${ROUTES.ADMIN.USERS.INDEX}/${USER_ID}`,
  })

  return { invalidateQueries, user: userEvent.setup({ delay: null }) }
}

const openRevoke = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  await user.click(await screen.findByRole("button", { name: copy.revoke }))

  return screen.findByRole("alertdialog", { name: copy.revokeDialog.title })
}

beforeEach(() => {
  mutations.resend.mockReset().mockResolvedValue({ email: EMAIL })
  mutations.revoke.mockReset().mockResolvedValue({ email: EMAIL })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("the admin's licence actions", () => {
  it("sends the purchase confirmation again and says where it went", async () => {
    const { user } = await renderCard({ license: licence() })

    await user.click(await screen.findByRole("button", { name: copy.resend }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(formattedText({ message: copy.resent, values: { email: EMAIL } }))
    })

    expect(mutations.resend).toHaveBeenCalledExactlyOnceWith({ userId: USER_ID }, expect.anything())
  })

  it("revokes the licence once the admin confirms, names the tier and refreshes the card", async () => {
    const { invalidateQueries, user } = await renderCard({ license: licence() })

    const dialog = await openRevoke(user)

    expect(
      within(dialog).getByText(
        formattedText({ message: copy.revokeDialog.description, values: { tier: pricingMessages.tiers.agency.name } }),
      ),
    ).toBeVisible()

    await user.click(within(dialog).getByRole("button", { name: copy.revokeDialog.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(formattedText({ message: copy.revoked, values: { email: EMAIL } }))
    })

    expect(mutations.revoke).toHaveBeenCalledExactlyOnceWith({ userId: USER_ID }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: LICENSE_QUERY_KEYS.ALL })
  })

  it("keeps the licence when the admin cancels", async () => {
    const { user } = await renderCard({ license: licence() })

    const dialog = await openRevoke(user)
    await user.click(within(dialog).getByRole("button", { name: copy.revokeDialog.cancel }))

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull()
    })

    expect(mutations.revoke).not.toHaveBeenCalled()
  })

  it("shows the error when either action fails", async () => {
    mutations.resend.mockRejectedValue(new AppError(ERROR_CODES.NOT_FOUND))
    mutations.revoke.mockRejectedValue(new AppError(ERROR_CODES.INTERNAL_ERROR))
    const { user } = await renderCard({ license: licence() })

    await user.click(await screen.findByRole("button", { name: copy.resend }))
    const dialog = await openRevoke(user)
    await user.click(within(dialog).getByRole("button", { name: copy.revokeDialog.confirm }))

    await waitFor(() => {
      expect(vi.mocked(toast.error).mock.calls).toStrictEqual([[errorsMessages.codes.NOT_FOUND], [errorsMessages.codes.INTERNAL_ERROR]])
    })

    expect(toast.success).not.toHaveBeenCalled()
  })

  it.each([
    { license: licence(LICENSE_STATUS.REVOKED), role: ROLE_CODES.ADMIN, when: "the licence is no longer active" },
    { license: licence(), role: ROLE_CODES.EDITOR, when: "the role may not change licences" },
  ])("offers no action when $when", async ({ license, role }) => {
    await renderCard({ license, role })

    await expect(screen.findByRole("heading", { level: 2, name: labels.title })).resolves.toBeVisible()
    expect(screen.queryByRole("button", { name: copy.resend })).toBeNull()
    expect(screen.queryByRole("button", { name: copy.revoke })).toBeNull()
  })
})
