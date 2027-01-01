import { PLATFORM } from "@saasyland/stack/api"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { createTranslator } from "use-intl"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { formattedText, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { AppError } from "~/src/modules/_core/utils/errors"
import { lessonTitleQuery } from "~/src/modules/lesson/use-cases/get-lesson-title"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { userActivationsQuery } from "~/src/modules/license/use-cases/get-user-activations"
import { userLicenseQuery } from "~/src/modules/license/use-cases/get-user-license"
import { resendPurchaseConfirmationMutation } from "~/src/modules/license/use-cases/resend-purchase-confirmation"
import { revokeUserLicenseMutation } from "~/src/modules/license/use-cases/revoke-user-license"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { omit } from "~/src/lib/collections/omit"
import { present } from "~/src/lib/testing/lib/present"

import {
  PURCHASED_AT,
  REFUNDABLE_UNTIL,
  userLicense,
} from "~/src/presentation/components/custom/admin/license/__test__/fixtures/user-license"
import {
  PROFILE_USER,
  profileCard,
  renderUserProfile,
} from "~/src/presentation/components/custom/admin/users/__test__/fixtures/user-profile"
import { UserLicensePending } from "~/src/presentation/components/custom/admin/users/user-license-pending"

import commonMessages from "~/messages/en-US/common.json"
import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import errorsMessages from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.users.license.json"
import { ROUTES } from "~/src/routes"

const { actions } = labels
const { email } = PROFILE_USER

const ACTIVATED_AT = new Date("2026-11-10T09:45:00.000Z")
const DELIVERED_AT = new Date("2026-11-11T16:20:00.000Z")
const LESSON_OPENED_AT = new Date("2026-11-11T12:05:00.000Z")
const LESSON_ID = "lesson-billing"
const MACHINES: License["userMachines"] = {
  activations: [
    { createdAt: ACTIVATED_AT, id: "activation-mac", label: "Studio Mac", platform: PLATFORM.MACOS },
    { createdAt: DELIVERED_AT, id: "activation-unknown", label: "Old laptop", platform: undefined },
  ],
  limit: 5,
  outcome: READ_OUTCOME.READY,
  userId: PROFILE_USER.id,
}

const t = createTranslator({
  formats: I18N.FORMATS,
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  messages: labels,
  timeZone: I18N.DEFAULT_TIMEZONE,
})
const dates = createTranslator({
  formats: I18N.FORMATS,
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  messages: commonMessages,
  timeZone: I18N.DEFAULT_TIMEZONE,
})
const dateTime = (value: Date): string => dates("dateTime", { value })

const MACHINE_STATES: [string, License["userMachines"], string][] = [
  ["has no machine limit", { ...MACHINES, activations: [], limit: null }, matchedText(t("activations.unlimited", { used: 0 }))],
  ["has not activated a machine", { ...MACHINES, activations: [] }, labels.activations.none],
  ["has no key from Polar yet", { outcome: READ_OUTCOME.NONE, userId: PROFILE_USER.id }, labels.activations.noKey],
  ["cannot be read from Polar", { outcome: READ_OUTCOME.UNAVAILABLE, userId: PROFILE_USER.id }, labels.activations.unavailable.title],
]

const renderLicense = ({
  license = userLicense({ activatedAt: ACTIVATED_AT }),
  machines = [MACHINES],
}: {
  readonly license?: License["userLicense"]
  readonly machines?: License["userMachines"][]
} = {}) =>
  renderUserProfile((queryClient) => {
    queryClient.setQueryData(userLicenseQuery({ userId: PROFILE_USER.id }).queryKey, { license })
    queryClient.setQueryData(userActivationsQuery({ userIds: [PROFILE_USER.id] }).queryKey, { machines })
    queryClient.setQueryData(lessonTitleQuery({ lessonId: LESSON_ID }).queryKey, {
      title: { course: { [I18N.SUPPORTED_LOCALE.EN_US]: "The walkthrough" }, lesson: { [I18N.SUPPORTED_LOCALE.EN_US]: "Billing" } },
    })
    queryClient.setQueryData(lessonTitleQuery({ lessonId: "lesson-gone" }).queryKey, { title: undefined })
  })

const detail = (label: string) => within(profileCard(labels.title)).getByText(label, { selector: "dt" }).nextElementSibling?.textContent

describe("admin licence card", () => {
  it("shows the tier, status, purchase, consent and first uses of a licence that can still be refunded", async () => {
    await renderLicense()

    expect(detail(labels.details.tier)).toBe(pricingMessages.tiers.complete.name)
    expect(detail(labels.details.status)).toBe(labels.status.active)
    expect(detail(labels.details.purchasedAt)).toBe(dateTime(PURCHASED_AT))
    expect(detail(labels.details.withdrawalConsent)).toBe(t("consent.given", { date: dateTime(PURCHASED_AT) }))
    expect(detail(labels.details.firstActivation)).toBe(dateTime(ACTIVATED_AT))
    expect(detail(labels.details.firstDownload)).toBe(labels.never)
    expect(detail(labels.details.firstLesson)).toBe(labels.never)
    expect(detail(labels.details.refund)).toBe(
      "Refundable until Nov 24, 2026, 9:30 AM UTC. The buyer consented to immediate delivery, the CLI has not downloaded templates with this licence, and no paid lesson has been opened yet.",
    )
  })

  it("names the first template download that ended the voluntary refund", async () => {
    await renderLicense({
      license: userLicense({
        deliveredAt: DELIVERED_AT,
        refund: { kind: LICENSE.REFUND_ELIGIBILITY.USED, usedAt: DELIVERED_AT, via: LICENSE.FIRST_USE.TEMPLATES },
      }),
    })

    expect(detail(labels.details.firstDownload)).toBe(dateTime(DELIVERED_AT))
    expect(detail(labels.details.refund)).toBe(
      "Not refundable. The buyer consented to immediate delivery, and the CLI downloaded templates with this licence on Nov 11, 2026, 4:20 PM UTC.",
    )
  })

  it("names the first paid lesson that ended the voluntary refund, before any template download", async () => {
    await renderLicense({
      license: userLicense({
        deliveredAt: DELIVERED_AT,
        lessonOpenedAt: LESSON_OPENED_AT,
        openedLessonId: LESSON_ID,
        refund: { kind: LICENSE.REFUND_ELIGIBILITY.USED, usedAt: LESSON_OPENED_AT, via: LICENSE.FIRST_USE.LESSON },
      }),
    })

    expect(detail(labels.details.firstLesson)).toBe(`${dateTime(LESSON_OPENED_AT)}BillingThe walkthrough`)
    expect(detail(labels.details.refund)).toBe(
      "Not refundable. The buyer consented to immediate delivery, and opened a paid lesson on Nov 11, 2026, 12:05 PM UTC.",
    )
  })

  it.each([
    ["was not recorded", null],
    ["has been deleted", "lesson-gone"],
  ])("shows only when the first paid lesson was opened when the lesson %s", async (_case, openedLessonId) => {
    await renderLicense({ license: userLicense({ lessonOpenedAt: LESSON_OPENED_AT, openedLessonId }) })

    expect(detail(labels.details.firstLesson)).toBe(dateTime(LESSON_OPENED_AT))
  })

  it("explains the statutory withdrawal of a purchase without recorded consent", async () => {
    await renderLicense({
      license: userLicense({
        deliveredAt: DELIVERED_AT,
        refund: { kind: LICENSE.REFUND_ELIGIBILITY.STATUTORY_WITHDRAWAL, until: REFUNDABLE_UNTIL },
        withdrawalConsentAt: null,
      }),
    })

    expect(detail(labels.details.withdrawalConsent)).toBe(labels.consent.notRecorded)
    expect(detail(labels.details.refund)).toBe(
      t("refund.statutoryWithdrawal", { date: dateTime(REFUNDABLE_UNTIL), days: REFUND_TERMS.WITHDRAWAL_DAYS }),
    )

    const refund = present(detail(labels.details.refund))

    expect(matchedText(refund)).toContain(`${REFUND_TERMS.WITHDRAWAL_DAYS} days`)
  })

  it("says when the refund period ended", async () => {
    await renderLicense({ license: userLicense({ refund: { endedAt: REFUNDABLE_UNTIL, kind: LICENSE.REFUND_ELIGIBILITY.EXPIRED } }) })

    expect(detail(labels.details.firstActivation)).toBe(labels.never)
    expect(detail(labels.details.refund)).toBe(
      t("refund.expired", { date: dateTime(REFUNDABLE_UNTIL), days: REFUND_TERMS.WITHDRAWAL_DAYS }),
    )
  })

  it("leaves out the refund terms of a licence that is no longer active", async () => {
    const refunded = omit({ keys: ["refund"], object: userLicense({ status: LICENSE.STATUS.REFUNDED }) })

    await renderLicense({ license: refunded })

    expect(detail(labels.details.status)).toBe(labels.status.refunded)
    expect(detail(labels.details.refund)).toBe(labels.refund.inactive)
  })

  it("lists the machines the licence has activated in Polar, with their system and when they were activated", async () => {
    await renderLicense()
    const shown = screen.getByRole("region", { name: labels.activations.title })

    const inUse = matchedText(t("activations.count", { limit: 5, used: 2 }))

    expect(within(shown).getByText(inUse)).toBeInTheDocument()
    expect(
      within(shown)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toStrictEqual([
      `Studio Mac${labels.activations.platforms.darwin}${t("activations.activated", { date: dateTime(ACTIVATED_AT) })}`,
      `Old laptop${labels.activations.platforms.unknown}${t("activations.activated", { date: dateTime(DELIVERED_AT) })}`,
    ])
  })

  it.each(MACHINE_STATES)("says so when the licence %s", async (_case, machines, shown) => {
    await renderLicense({ machines: [machines] })

    expect(within(screen.getByRole("region", { name: labels.activations.title })).getByText(shown)).toBeInTheDocument()
  })

  it("leaves the machines out when the read has no entry for the account", async () => {
    await renderLicense({ machines: [] })

    expect(screen.queryByRole("region", { name: labels.activations.title })).toBeNull()
  })

  it("says so when the account has no licence", async () => {
    await renderUserProfile()

    expect(within(profileCard(labels.title)).getByText(labels.none)).toBeVisible()
    expect(screen.queryByText(labels.details.tier)).toBeNull()
  })

  it("draws a placeholder row for each detail and for the refund, as the card does", async () => {
    await renderLicense()
    const rows = profileCard(labels.title).querySelectorAll("dl > div")
    const { container } = render(<UserLicensePending />)

    expect(rows).toHaveLength(LICENSE.USER_DETAILS.length + 1)
    expect(container.querySelectorAll("[data-slot=card-content] > div:first-child > div")).toHaveLength(rows.length)
  })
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
    await renderLicense({ license: userLicense({ status: LICENSE.STATUS.REVOKED }) })

    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
    expect(screen.queryByRole("button", { name: actions.resend })).toBeNull()
    expect(screen.queryByRole("button", { name: actions.revoke })).toBeNull()
  })

  it("leaves the user for the dashboard once the admin's role may no longer read users", async () => {
    const { queryClient, router } = await renderLicense()

    act(() => {
      queryClient.setQueryData(currentSessionQuery.queryKey, createAuthSessionFixture({ role: AUTH.ROLE.EDITOR }))
    })

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: actions.resend })).toBeNull()
    })

    expect(screen.queryByRole("button", { name: actions.revoke })).toBeNull()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.ADMIN.INDEX)
    })
  })
})
