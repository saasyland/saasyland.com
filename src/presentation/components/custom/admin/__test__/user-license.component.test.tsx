import { PLATFORM } from "@saasyland/stack/api"
import { QueryClient } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import { createTranslator } from "use-intl"
import { describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { lessonTitleQuery } from "~/src/modules/lesson/use-cases/get-lesson-title"
import { FIRST_USE, LICENSE_STATUS, LICENSE_TIER, REFUND_ELIGIBILITY } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { userActivationsQuery } from "~/src/modules/license/use-cases/get-user-activations"
import { userLicenseQuery } from "~/src/modules/license/use-cases/get-user-license"

import { USER_LICENSE_DETAILS } from "~/src/data/license"
import { REFUND_TERMS } from "~/src/data/refunds"

import { omit } from "~/src/lib/omit"

import { adminQueryClient, renderAdminRoute } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UserLicense } from "~/src/presentation/components/custom/admin/users/user-license"
import { UserLicensePending } from "~/src/presentation/components/custom/admin/users/user-license-pending"
import { USER_PROFILE_SECTIONS } from "~/src/presentation/components/custom/admin/users/user-profile-sections-pending"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import datesMessages from "~/messages/en-US/dates.json"
import labels from "~/messages/en-US/pages.admin.users.license.json"
import { ROUTES } from "~/src/routes"

const USER_ID = "grace"
const PURCHASED_AT = new Date("2026-11-10T09:30:00.000Z")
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
  userId: "grace",
}
const PERIOD_END = new Date("2026-11-24T09:30:00.000Z")

const t = createTranslator({ formats: I18N.FORMATS, locale: "en-US", messages: labels, timeZone: I18N.DEFAULT_TIMEZONE })
const dates = createTranslator({ formats: I18N.FORMATS, locale: "en-US", messages: datesMessages, timeZone: I18N.DEFAULT_TIMEZONE })
const dateTime = (value: Date): string => dates("dateTime", { value })

const licence = (overrides: Partial<NonNullable<License["userLicense"]>> = {}): NonNullable<License["userLicense"]> => ({
  activatedAt: ACTIVATED_AT,
  deliveredAt: null,
  lessonOpenedAt: null,
  openedLessonId: null,
  purchaseCreatedAt: PURCHASED_AT,
  refund: { kind: REFUND_ELIGIBILITY.REFUNDABLE, until: PERIOD_END },
  status: LICENSE_STATUS.ACTIVE,
  tier: LICENSE_TIER.COMPLETE,
  withdrawalConsentAt: PURCHASED_AT,
  ...overrides,
})

const MACHINE_STATES: [string, License["userMachines"], string][] = [
  ["has no machine limit", { ...MACHINES, activations: [], limit: null }, matchedText(t("activations.unlimited", { used: 0 }))],
  ["has not activated a machine", { ...MACHINES, activations: [] }, labels.activations.none],
  ["has no key from Polar yet", { outcome: READ_OUTCOME.NONE, userId: USER_ID }, labels.activations.noKey],
  ["cannot be read from Polar", { outcome: READ_OUTCOME.UNAVAILABLE, userId: USER_ID }, labels.activations.unavailable.title],
]

const renderCard = ({
  license,
  machines = [MACHINES],
}: {
  readonly license: License["userLicense"]
  readonly machines?: readonly License["userMachines"][]
}) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(userLicenseQuery({ userId: USER_ID }).queryKey, { license })
  queryClient.setQueryData(userActivationsQuery({ userIds: [USER_ID] }).queryKey, { machines: [...machines] })
  queryClient.setQueryData(lessonTitleQuery({ lessonId: LESSON_ID }).queryKey, {
    title: { course: { "en-US": "The walkthrough" }, lesson: { "en-US": "Billing" } },
  })
  queryClient.setQueryData(lessonTitleQuery({ lessonId: "lesson-gone" }).queryKey, { title: undefined })

  return renderAdminRoute({
    Page: UserLicense,
    path: `${ROUTES.ADMIN.USERS.INDEX}/$userId`,
    queryClient,
    url: `${ROUTES.ADMIN.USERS.INDEX}/${USER_ID}`,
  })
}

const detail = (label: string): string | null => screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent ?? null

const card = async (): Promise<HTMLElement> => {
  const heading = await screen.findByRole("heading", { level: 2, name: labels.title })

  const container = present(heading.closest<HTMLElement>("[data-slot=card]"))

  return container
}

describe("admin licence card", () => {
  it("shows the tier, status, purchase, consent and first uses of a licence that can still be refunded", async () => {
    await renderCard({ license: licence() })
    await card()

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
    await renderCard({
      license: licence({
        deliveredAt: DELIVERED_AT,
        refund: { kind: REFUND_ELIGIBILITY.USED, usedAt: DELIVERED_AT, via: FIRST_USE.TEMPLATES },
      }),
    })
    await card()

    expect(detail(labels.details.firstDownload)).toBe(dateTime(DELIVERED_AT))
    expect(detail(labels.details.refund)).toBe(
      "Not refundable. The buyer consented to immediate delivery, and the CLI downloaded templates with this licence on Nov 11, 2026, 4:20 PM UTC.",
    )
  })

  it("names the first paid lesson that ended the voluntary refund, before any template download", async () => {
    await renderCard({
      license: licence({
        deliveredAt: DELIVERED_AT,
        lessonOpenedAt: LESSON_OPENED_AT,
        openedLessonId: LESSON_ID,
        refund: { kind: REFUND_ELIGIBILITY.USED, usedAt: LESSON_OPENED_AT, via: FIRST_USE.LESSON },
      }),
    })
    await card()

    expect(detail(labels.details.firstLesson)).toBe(`${dateTime(LESSON_OPENED_AT)}BillingThe walkthrough`)
    expect(detail(labels.details.refund)).toBe(
      "Not refundable. The buyer consented to immediate delivery, and opened a paid lesson on Nov 11, 2026, 12:05 PM UTC.",
    )
  })

  it.each([
    ["was not recorded", null],
    ["has been deleted", "lesson-gone"],
  ])("shows only when the first paid lesson was opened when the lesson %s", async (_case, openedLessonId) => {
    await renderCard({ license: licence({ lessonOpenedAt: LESSON_OPENED_AT, openedLessonId }) })
    await card()

    expect(detail(labels.details.firstLesson)).toBe(dateTime(LESSON_OPENED_AT))
  })

  it("explains the statutory withdrawal of a purchase without recorded consent", async () => {
    await renderCard({
      license: licence({
        deliveredAt: DELIVERED_AT,
        refund: { kind: REFUND_ELIGIBILITY.STATUTORY_WITHDRAWAL, until: PERIOD_END },
        withdrawalConsentAt: null,
      }),
    })
    await card()

    expect(detail(labels.details.withdrawalConsent)).toBe(labels.consent.notRecorded)
    expect(detail(labels.details.refund)).toBe(
      t("refund.statutoryWithdrawal", { date: dateTime(PERIOD_END), days: REFUND_TERMS.WITHDRAWAL_DAYS }),
    )

    const refund = present(detail(labels.details.refund))

    expect(matchedText(refund)).toContain(`${String(REFUND_TERMS.WITHDRAWAL_DAYS)} days`)
  })

  it("says when the refund period ended", async () => {
    await renderCard({ license: licence({ activatedAt: null, refund: { endedAt: PERIOD_END, kind: REFUND_ELIGIBILITY.EXPIRED } }) })
    await card()

    expect(detail(labels.details.firstActivation)).toBe(labels.never)
    expect(detail(labels.details.refund)).toBe(t("refund.expired", { date: dateTime(PERIOD_END), days: REFUND_TERMS.WITHDRAWAL_DAYS }))
  })

  it("leaves out the refund terms of a licence that is no longer active", async () => {
    const refunded = omit({ keys: ["refund"], object: licence({ status: LICENSE_STATUS.REFUNDED }) })

    await renderCard({ license: refunded })
    await card()

    expect(detail(labels.details.status)).toBe(labels.status.refunded)
    expect(detail(labels.details.refund)).toBe(labels.refund.inactive)
  })

  it("lists the machines the licence has activated in Polar, with their system and when they were activated", async () => {
    await renderCard({ license: licence() })
    await card()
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
    await renderCard({ license: licence(), machines: [machines] })
    await card()

    expect(within(screen.getByRole("region", { name: labels.activations.title })).getByText(shown)).toBeInTheDocument()
  })

  it("leaves the machines out when the read has no entry for the account", async () => {
    await renderCard({ license: licence(), machines: [] })
    await card()

    expect(screen.queryByRole("region", { name: labels.activations.title })).toBeNull()
  })

  it("says so when the account has no licence", async () => {
    await renderCard({ license: undefined })

    expect(within(await card()).getByText(labels.none)).toBeInTheDocument()
    expect(screen.queryByText(labels.details.tier)).toBeNull()
  })

  it("draws a placeholder row for each detail and for the refund, as the card does", async () => {
    await renderCard({ license: licence() })
    const shown = await card()
    const rows = shown.querySelectorAll("dl > div")
    const { container } = render(<UserLicensePending />)

    expect(rows).toHaveLength(USER_LICENSE_DETAILS.length + 1)
    expect(container.querySelectorAll("[data-slot=card-content] > div:first-child > div")).toHaveLength(rows.length)
  })
})

describe("licence section of the user profile", () => {
  const section = USER_PROFILE_SECTIONS.find(({ Pending }) => Pending === UserLicensePending)

  it("loads the licence and its machines in Polar", async () => {
    const queryClient = new QueryClient()
    const query = vi.spyOn(queryClient, "query").mockResolvedValue({ license: undefined })

    await section?.load({ queryClient, userId: USER_ID })

    expect(query.mock.calls.map(([options]) => options.queryKey)).toStrictEqual([
      userLicenseQuery({ userId: USER_ID }).queryKey,
      userActivationsQuery({ userIds: [USER_ID] }).queryKey,
    ])
  })

  it("also loads the title of the first paid lesson the licence opened", async () => {
    const queryClient = new QueryClient()
    const query = vi.spyOn(queryClient, "query").mockResolvedValue({ license: { openedLessonId: LESSON_ID } })

    await section?.load({ queryClient, userId: USER_ID })

    expect(query.mock.calls.map(([options]) => options.queryKey)).toStrictEqual([
      userLicenseQuery({ userId: USER_ID }).queryKey,
      userActivationsQuery({ userIds: [USER_ID] }).queryKey,
      lessonTitleQuery({ lessonId: LESSON_ID }).queryKey,
    ])
  })
})
