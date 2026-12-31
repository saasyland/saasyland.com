import { env } from "cloudflare:workers"

import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { auditEntries } from "~/src/modules/audit-log/__test__/fixtures/audit-entries"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { resendPurchaseConfirmationMutation } from "~/src/modules/license/use-cases/resend-purchase-confirmation"
import { sendPurchaseConfirmationEmail } from "~/src/modules/license/use-cases/send-purchase-confirmation-email"
import { user } from "~/src/modules/user/user.schema"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"
import { createPolarOrder } from "~/src/lib/testing/mocks/polar"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

const ADMIN_ID = "01900000-0000-7000-8000-0000000000c1"
const HOLDER_ID = "01900000-0000-7000-8000-0000000000c2"
const HOLDER = { email: "holder@example.test", id: HOLDER_ID }
const CONSENTED_AT = new Date("2026-11-10T09:30:00.000Z")

const resend = (userId = HOLDER_ID) => executeMutation({ options: resendPurchaseConfirmationMutation, variables: { userId } })

const holdLicense = (fields: Partial<License["insert"]> = {}) =>
  db.insert(license).values({
    id: crypto.randomUUID(),
    polarCustomerId: "cus_holder",
    tier: LICENSE.TIER.AGENCY,
    userId: HOLDER_ID,
    ...fields,
  })

const confirmations = () =>
  getSentEmails(HOLDER.email).filter(
    ({ idempotencyKey }) => idempotencyKey?.startsWith(`${LICENSE.EMAIL_PURPOSE.PURCHASE_CONFIRMATION}/`) === true,
  )

const signIn = (role: string = AUTH.ROLE.ADMIN): void => {
  signInAs({ id: ADMIN_ID, role })
}

beforeEach(async () => {
  await db.delete(auditLog)
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: HOLDER.email, id: HOLDER_ID, name: "Holder" })
  signIn()
})

describe("resendPurchaseConfirmation", () => {
  it("sends the purchase confirmation of the licence's order again, even within a day of the first, and records who sent it", async () => {
    const order = createPolarOrder({ externalCustomerId: HOLDER_ID, productId: env.POLAR_PRODUCT_ID_AGENCY })
    await holdLicense({ polarOrderId: order.id, withdrawalConsentAt: CONSENTED_AT })
    await sendPurchaseConfirmationEmail({ order, recipient: HOLDER, tier: LICENSE.TIER.AGENCY, withdrawalConsent: true })

    await expect(resend()).resolves.toStrictEqual({ email: HOLDER.email })

    await resend()

    const [first, ...again] = confirmations()

    expect(again).toHaveLength(2)
    expect(new Set(confirmations().map(({ idempotencyKey }) => idempotencyKey)).size).toBe(3)
    expect(again.map(({ html, subject }) => ({ html, subject }))).toStrictEqual([
      { html: first?.html, subject: first?.subject },
      { html: first?.html, subject: first?.subject },
    ])
    await expect(auditEntries()).resolves.toStrictEqual([
      { action: AUDIT_LOG.ACTION.RESEND_PURCHASE_CONFIRMATION, actorId: ADMIN_ID, targetId: HOLDER_ID },
      { action: AUDIT_LOG.ACTION.RESEND_PURCHASE_CONFIRMATION, actorId: ADMIN_ID, targetId: HOLDER_ID },
    ])
  })

  it.each([
    { arrange: () => Promise.resolve(), when: "the account holds no licence" },
    { arrange: () => holdLicense({ polarOrderId: "ord_revoked", status: LICENSE.STATUS.REVOKED }), when: "the licence was revoked" },
  ])("answers NOT_FOUND when $when", async ({ arrange }) => {
    await arrange()

    await expect(resend()).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    expect(confirmations()).toStrictEqual([])
  })

  it("refuses an editor, who may not email buyers", async () => {
    signIn(AUTH.ROLE.EDITOR)

    await expect(resend()).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})
