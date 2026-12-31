import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { WITHDRAWAL_LICENSES, WITHDRAWAL_USERS, seedWithdrawalBuyers } from "~/src/modules/withdrawal/__test__/fixtures/withdrawal"
import { userWithdrawalsQuery } from "~/src/modules/withdrawal/use-cases/get-user-withdrawals"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import { withdrawal } from "~/src/modules/withdrawal/withdrawal.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const ACKNOWLEDGED_AT = new Date("2026-11-12T12:00:05.000Z")

const FIRST = {
  acknowledgedAt: ACKNOWLEDGED_AT,
  channel: WITHDRAWAL.CHANNEL.PUBLIC,
  eligibility: WITHDRAWAL.ELIGIBILITY.REFUNDABLE,
  email: "buyer@example.test",
  id: "01900000-0000-7000-8000-000000000201",
  licenseId: WITHDRAWAL_LICENSES.BUYER,
  locale: I18N.SUPPORTED_LOCALE.DE_DE,
  name: "Ada Buyer",
  reference: "SAASY-0042",
  userId: WITHDRAWAL_USERS.BUYER.id,
} as const

const SECOND = {
  ...FIRST,
  acknowledgedAt: undefined,
  channel: WITHDRAWAL.CHANNEL.ACCOUNT,
  eligibility: WITHDRAWAL.ELIGIBILITY.USED,
  email: "ada@example.test",
  id: "01900000-0000-7000-8000-000000000202",
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  name: "Ada B.",
} as const

const OTHER_ACCOUNT = {
  ...SECOND,
  eligibility: WITHDRAWAL.ELIGIBILITY.UNMATCHED,
  id: "01900000-0000-7000-8000-000000000203",
  licenseId: undefined,
  userId: WITHDRAWAL_USERS.VISITOR.id,
} as const

beforeEach(async () => {
  await seedWithdrawalBuyers()
  await db.insert(withdrawal).values([FIRST, SECOND, OTHER_ACCOUNT])
})

describe("getUserWithdrawals", () => {
  it("lists an account's withdrawal statements for an administrator, newest first", async () => {
    signInAs({ id: WITHDRAWAL_USERS.ADMIN.id, role: AUTH.ROLE.ADMIN })

    const { rows } = await executeQuery(userWithdrawalsQuery({ userId: WITHDRAWAL_USERS.BUYER.id }))

    expect(rows.map(({ id }) => id)).toStrictEqual([SECOND.id, FIRST.id])
    expect(rows[0]).toMatchObject({ acknowledgedAt: null, channel: SECOND.channel, eligibility: SECOND.eligibility, name: SECOND.name })
    expect(rows[1]).toMatchObject({
      acknowledgedAt: ACKNOWLEDGED_AT,
      channel: FIRST.channel,
      eligibility: FIRST.eligibility,
      email: FIRST.email,
      name: FIRST.name,
      reference: FIRST.reference,
    })
    expect(rows[1]?.createdAt).toBeInstanceOf(Date)
  })

  it("is for staff only", async () => {
    signInAs({ id: WITHDRAWAL_USERS.ADMIN.id, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(userWithdrawalsQuery({ userId: WITHDRAWAL_USERS.BUYER.id }))).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})
