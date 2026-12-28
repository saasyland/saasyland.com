import { render, within } from "@testing-library/react"
import { createTranslator } from "use-intl"
import { assert, describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { userWithdrawalsQuery } from "~/src/modules/withdrawal/use-cases/get-user-withdrawals"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import {
  PROFILE_USER,
  profileCard,
  renderUserProfile,
} from "~/src/presentation/components/custom/admin/users/__test__/fixtures/user-profile"
import { UserWithdrawalsPending } from "~/src/presentation/components/custom/admin/users/user-withdrawals-pending"

import commonMessages from "~/messages/en-US/common.json"
import labels from "~/messages/en-US/pages.admin.users.license.json"

const RECEIVED_AT = new Date("2026-11-12T12:00:00.000Z")
const ACKNOWLEDGED_AT = new Date("2026-11-12T12:00:04.000Z")

const t = createTranslator({
  formats: I18N.FORMATS,
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  messages: labels.withdrawals,
  timeZone: I18N.DEFAULT_TIMEZONE,
})
const dates = createTranslator({
  formats: I18N.FORMATS,
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  messages: commonMessages,
  timeZone: I18N.DEFAULT_TIMEZONE,
})
const dateTime = (value: Date): string => dates("dateTime", { value })

const statement = (overrides: Partial<Withdrawal["userRow"]> = {}): Withdrawal["userRow"] => ({
  acknowledgedAt: ACKNOWLEDGED_AT,
  channel: WITHDRAWAL.CHANNEL.PUBLIC,
  createdAt: RECEIVED_AT,
  eligibility: WITHDRAWAL.ELIGIBILITY.REFUNDABLE,
  email: "grace@example.test",
  id: "statement-1",
  name: "Grace Hopper",
  reference: "SAASY-0042",
  ...overrides,
})

const renderWithdrawals = (rows: Withdrawal["userRow"][]) =>
  renderUserProfile((queryClient) => {
    queryClient.setQueryData(userWithdrawalsQuery({ userId: PROFILE_USER.id }).queryKey, { rows })
  })

const detailsOf = (item: HTMLElement): Record<string, string | null> =>
  Object.fromEntries(
    within(item)
      .getAllByRole("term")
      .map((term) => [term.textContent, term.nextElementSibling?.textContent ?? null]),
  )

describe("admin withdrawal statements", () => {
  it("lists each statement with what the buyer gave, how they were identified, the terms then and the acknowledgement", async () => {
    await renderWithdrawals([
      statement(),
      statement({ acknowledgedAt: null, channel: WITHDRAWAL.CHANNEL.ACCOUNT, eligibility: WITHDRAWAL.ELIGIBILITY.USED, id: "statement-2" }),
    ])

    const items = within(profileCard(labels.withdrawals.title)).getAllByRole("listitem")

    expect(items).toHaveLength(2)

    const [first, second] = items
    assert(first, "Two statements were expected")
    assert(second, "Two statements were expected")

    const received = t("received", { date: dateTime(RECEIVED_AT) })

    expect(within(first).getByText(received)).toBeInTheDocument()
    expect(detailsOf(first)).toStrictEqual({
      [labels.withdrawals.details.name]: "Grace Hopper",
      [labels.withdrawals.details.email]: "grace@example.test",
      [labels.withdrawals.details.reference]: "SAASY-0042",
      [labels.withdrawals.details.channel]: labels.withdrawals.channel.public,
      [labels.withdrawals.details.eligibility]: t("eligibility.refundable", { days: REFUND_TERMS.WITHDRAWAL_DAYS }),
      [labels.withdrawals.details.acknowledgement]: t("acknowledgement.sent", { date: dateTime(ACKNOWLEDGED_AT) }),
    })
    expect(detailsOf(second)).toMatchObject({
      [labels.withdrawals.details.channel]: labels.withdrawals.channel.account,
      [labels.withdrawals.details.eligibility]: labels.withdrawals.eligibility.used,
      [labels.withdrawals.details.acknowledgement]: labels.withdrawals.acknowledgement.notSent,
    })
  })

  it("says so when the account has sent no statement", async () => {
    await renderUserProfile()

    const statements = within(profileCard(labels.withdrawals.title))

    expect(statements.getByText(labels.withdrawals.none)).toBeVisible()
    expect(statements.queryByRole("list")).toBeNull()
  })

  it("draws the card's heading and one line while it loads", () => {
    const { container } = render(<UserWithdrawalsPending />)

    expect(container.querySelectorAll("[data-slot=skeleton]")).toHaveLength(2)
  })
})
