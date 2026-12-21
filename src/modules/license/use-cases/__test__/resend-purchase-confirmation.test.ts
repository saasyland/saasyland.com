import { env } from "cloudflare:workers"

import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { createPolarOrder } from "~/src/platform/testing/mocks/polar"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { LICENSE_EMAIL_PURPOSE, LICENSE_STATUS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { resendPurchaseConfirmationMutation } from "~/src/modules/license/use-cases/resend-purchase-confirmation"
import { sendPurchaseConfirmationEmail } from "~/src/modules/license/use-cases/send-purchase-confirmation-email"
import { user } from "~/src/modules/user/user.schema"

const ADMIN_ID = "01900000-0000-7000-8000-0000000000c1"
const HOLDER_ID = "01900000-0000-7000-8000-0000000000c2"
const HOLDER = { email: "holder@example.test", id: HOLDER_ID }
const CONSENTED_AT = new Date("2026-11-10T09:30:00.000Z")

const resend = (userId = HOLDER_ID) => executeMutation({ options: resendPurchaseConfirmationMutation, variables: { userId } })

const holdLicense = (fields: Partial<typeof license.$inferInsert> = {}) =>
  db.insert(license).values({
    id: crypto.randomUUID(),
    polarCustomerId: "cus_holder",
    tier: LICENSE_TIER.AGENCY,
    userId: HOLDER_ID,
    ...fields,
  })

const confirmations = () =>
  getSentEmails(HOLDER.email).filter(
    ({ idempotencyKey }) => idempotencyKey?.startsWith(`${LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION}/`) === true,
  )

const auditEntries = () => db.select({ action: auditLog.action, actorId: auditLog.actorId, targetId: auditLog.targetId }).from(auditLog)

const signIn = (role: string = ROLE_CODES.ADMIN): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role, userId: ADMIN_ID }))
}

beforeEach(async () => {
  await db.delete(auditLog)
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: HOLDER.email, id: HOLDER_ID, name: "Holder" })
  signIn()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("resendPurchaseConfirmation", () => {
  it("sends the purchase confirmation of the licence's order again, even within a day of the first, and records who sent it", async () => {
    const order = createPolarOrder({ externalCustomerId: HOLDER_ID, productId: env.POLAR_PRODUCT_ID_AGENCY })
    await holdLicense({ polarOrderId: order.id, withdrawalConsentAt: CONSENTED_AT })
    await sendPurchaseConfirmationEmail({ order, recipient: HOLDER, tier: LICENSE_TIER.AGENCY, withdrawalConsent: true })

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
      { action: AUDIT_LOG_ACTION.RESEND_PURCHASE_CONFIRMATION, actorId: ADMIN_ID, targetId: HOLDER_ID },
      { action: AUDIT_LOG_ACTION.RESEND_PURCHASE_CONFIRMATION, actorId: ADMIN_ID, targetId: HOLDER_ID },
    ])
  })

  it.each([
    { arrange: () => Promise.resolve(), when: "the account holds no licence" },
    { arrange: () => holdLicense({ polarOrderId: "ord_revoked", status: LICENSE_STATUS.REVOKED }), when: "the licence was revoked" },
  ])("answers NOT_FOUND when $when", async ({ arrange }) => {
    await arrange()

    await expect(resend()).rejects.toThrow(ERROR_CODES.NOT_FOUND)
    expect(confirmations()).toStrictEqual([])
  })

  it("refuses an editor, who may not email buyers", async () => {
    signIn(ROLE_CODES.EDITOR)

    await expect(resend()).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
