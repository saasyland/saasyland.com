import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { TIME } from "~/src/modules/_core/constants/time"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { order } from "~/src/modules/order/order.schema"
import {
  PURCHASED_AT,
  WITHDRAWAL_LICENSES,
  WITHDRAWAL_ORDERS,
  WITHDRAWAL_USERS,
  seedWithdrawalBuyers,
} from "~/src/modules/withdrawal/__test__/fixtures/withdrawal"
import { withdrawalContractQuery } from "~/src/modules/withdrawal/use-cases/get-withdrawal-contract"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import { withdrawal } from "~/src/modules/withdrawal/withdrawal.schema"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const SERVER_NOW = new Date("2026-11-12T12:00:00.000Z")
const PERIOD_END = new Date(PURCHASED_AT.getTime() + REFUND_TERMS.WITHDRAWAL_DAYS * TIME.MILLISECONDS_PER_DAY)

const statementFor = ({ licenseId, polarOrderId }: Pick<Withdrawal["insert"], "licenseId" | "polarOrderId">) => ({
  channel: WITHDRAWAL.CHANNEL.ACCOUNT,
  eligibility: WITHDRAWAL.ELIGIBILITY.REFUNDABLE,
  email: "buyer@example.test",
  id: crypto.randomUUID(),
  licenseId,
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  name: "Ada Buyer",
  polarOrderId,
  reference: WITHDRAWAL_ORDERS.BUYER.invoiceNumber,
  userId: WITHDRAWAL_USERS.BUYER.id,
})

beforeEach(async () => {
  vi.useFakeTimers({ now: SERVER_NOW, toFake: ["Date"] })
  await seedWithdrawalBuyers()
})

describe("getWithdrawalContract", () => {
  it("names the signed-in buyer's active licence by its invoice number, with their details and its terms at the server's time", async () => {
    signInAs({ id: WITHDRAWAL_USERS.BUYER.id, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(withdrawalContractQuery)).resolves.toStrictEqual({
      contract: {
        eligibility: { kind: LICENSE.REFUND_ELIGIBILITY.REFUNDABLE, until: PERIOD_END },
        email: "test@example.com",
        name: "Test User",
        purchasedAt: PURCHASED_AT,
        receivedAt: undefined,
        reference: WITHDRAWAL_ORDERS.BUYER.invoiceNumber,
        tier: LICENSE.TIER.COMPLETE,
      },
    })
  })

  it("says that the purchase was used when the buyer opened a paid lesson, and when", async () => {
    const openedAt = new Date("2026-11-11T08:00:00.000Z")
    await db.update(license).set({ lessonOpenedAt: openedAt, openedLessonId: "lesson-1" }).where(eq(license.id, WITHDRAWAL_LICENSES.BUYER))
    signInAs({ id: WITHDRAWAL_USERS.BUYER.id, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(withdrawalContractQuery)).resolves.toMatchObject({
      contract: { eligibility: { kind: LICENSE.REFUND_ELIGIBILITY.USED, usedAt: openedAt, via: LICENSE.FIRST_USE.LESSON } },
    })
  })

  it("names the licence by its Polar order ID while the site holds no copy of the order", async () => {
    signInAs({ id: WITHDRAWAL_USERS.NO_CONSENT.id, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(withdrawalContractQuery)).resolves.toMatchObject({
      contract: { eligibility: { kind: LICENSE.REFUND_ELIGIBILITY.STATUTORY_WITHDRAWAL }, reference: WITHDRAWAL_ORDERS.NO_CONSENT.id },
    })
  })

  it("says when the latest statement for the licence's current order arrived, and ignores others", async () => {
    signInAs({ id: WITHDRAWAL_USERS.BUYER.id, role: AUTH.ROLE.CUSTOMER })
    await db
      .insert(withdrawal)
      .values([
        statementFor({ licenseId: undefined, polarOrderId: WITHDRAWAL_ORDERS.BUYER.id }),
        statementFor({ licenseId: WITHDRAWAL_LICENSES.BUYER, polarOrderId: "ord_earlier" }),
      ])

    await expect(executeQuery(withdrawalContractQuery)).resolves.toMatchObject({ contract: { receivedAt: undefined } })

    const current = statementFor({ licenseId: WITHDRAWAL_LICENSES.BUYER, polarOrderId: WITHDRAWAL_ORDERS.BUYER.id })
    await db.insert(withdrawal).values(current)
    const [received] = await db.select({ createdAt: withdrawal.createdAt }).from(withdrawal).where(eq(withdrawal.id, current.id))

    await expect(executeQuery(withdrawalContractQuery)).resolves.toMatchObject({ contract: { receivedAt: received?.createdAt } })
  })

  it("has no contract for an account without an active licence", async () => {
    signInAs({ id: WITHDRAWAL_USERS.REFUNDED.id, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(withdrawalContractQuery)).resolves.toStrictEqual({ contract: undefined })

    signInAs({ id: WITHDRAWAL_USERS.VISITOR.id, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(withdrawalContractQuery)).resolves.toStrictEqual({ contract: undefined })
  })

  it("is for signed-in accounts only", async () => {
    signOut()

    await expect(executeQuery(withdrawalContractQuery)).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })

  it("keeps the order copy and the licence apart: a copy for another order does not rename the licence", async () => {
    signInAs({ id: WITHDRAWAL_USERS.BUYER.id, role: AUTH.ROLE.CUSTOMER })
    await db.update(license).set({ polarOrderId: "ord_upgrade" }).where(eq(license.id, WITHDRAWAL_LICENSES.BUYER))

    await expect(executeQuery(withdrawalContractQuery)).resolves.toMatchObject({ contract: { reference: "ord_upgrade" } })
    await expect(db.select({ id: order.id }).from(order)).resolves.toHaveLength(1)
  })
})
