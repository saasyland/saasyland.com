import { env } from "cloudflare:workers"

import { eq } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf } from "~/src/platform/testing/mocks/polar"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_LICENSE_KEY_STATUS } from "~/src/integrations/polar/polar.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { LICENSE_EMAIL_PURPOSE, LICENSE_STATUS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { revokeUserLicenseMutation } from "~/src/modules/license/use-cases/revoke-user-license"
import { user } from "~/src/modules/user/user.schema"

const ADMIN_ID = "01900000-0000-7000-8000-0000000000b1"
const HOLDER_ID = "01900000-0000-7000-8000-0000000000b2"
const HOLDER_EMAIL = "holder@example.test"

const revoke = (userId = HOLDER_ID) => executeMutation({ options: revokeUserLicenseMutation, variables: { userId } })

const paidOrder = () => createPolarOrder({ externalCustomerId: HOLDER_ID, productId: env.POLAR_PRODUCT_ID_COMPLETE })

const holdLicense = (fields: Partial<typeof license.$inferInsert> = {}) =>
  db.insert(license).values({
    id: crypto.randomUUID(),
    polarCustomerId: "cus_holder",
    tier: LICENSE_TIER.COMPLETE,
    userId: HOLDER_ID,
    ...fields,
  })

const heldStatus = async () => {
  const [row] = await db.select({ status: license.status }).from(license).where(eq(license.userId, HOLDER_ID))

  return row?.status
}

const revocationNotices = () =>
  getSentEmails(HOLDER_EMAIL).filter(
    ({ idempotencyKey }) => idempotencyKey?.startsWith(`${LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE}/`) === true,
  )

const auditEntries = () => db.select({ action: auditLog.action, actorId: auditLog.actorId, targetId: auditLog.targetId }).from(auditLog)

const signIn = (role: string = ROLE_CODES.ADMIN): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role, userId: ADMIN_ID }))
}

beforeEach(async () => {
  await db.delete(auditLog)
  await db.delete(revokedLicenseOrder)
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: HOLDER_EMAIL, id: HOLDER_ID, name: "Holder" })
  signIn()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("revokeUserLicense", () => {
  it("revokes the key in Polar, ends the licence for its order, tells the holder and records who revoked it", async () => {
    const order = paidOrder()
    const licenseKey = polarLicenseKeyOf(grantPolarLicenseKey({ order }))
    await holdLicense({ key: licenseKey.key, polarLicenseKeyId: licenseKey.id, polarOrderId: order.id })

    await expect(revoke()).resolves.toStrictEqual({ email: HOLDER_EMAIL })

    const { status } = await polar.licenseKeys.get(licenseKey.id)

    expect(status).toBe(POLAR_LICENSE_KEY_STATUS.REVOKED)
    await expect(heldStatus()).resolves.toBe(LICENSE_STATUS.REVOKED)
    await expect(db.select().from(revokedLicenseOrder)).resolves.toStrictEqual([{ polarOrderId: order.id, userId: HOLDER_ID }])
    expect(revocationNotices()).toHaveLength(1)
    await expect(auditEntries()).resolves.toStrictEqual([
      { action: AUDIT_LOG_ACTION.REVOKE_LICENSE, actorId: ADMIN_ID, targetId: HOLDER_ID },
    ])
  })

  it("ends a licence whose key Polar has not issued yet without asking Polar for it", async () => {
    const order = paidOrder()
    await holdLicense({ polarOrderId: order.id })

    await revoke()

    await expect(heldStatus()).resolves.toBe(LICENSE_STATUS.REVOKED)
    expect(revocationNotices()).toHaveLength(1)
  })

  it.each([
    { arrange: () => Promise.resolve(), when: "the account holds no licence" },
    { arrange: () => holdLicense({ polarOrderId: "ord_refunded", status: LICENSE_STATUS.REFUNDED }), when: "the licence was refunded" },
    { arrange: () => holdLicense({ polarOrderId: null }), when: "the licence has no order" },
  ])("answers NOT_FOUND when $when", async ({ arrange }) => {
    await arrange()

    await expect(revoke()).rejects.toThrow(ERROR_CODES.NOT_FOUND)
    await expect(auditEntries()).resolves.toStrictEqual([])
  })

  it("refuses an editor, who may not revoke licences", async () => {
    signIn(ROLE_CODES.EDITOR)
    await holdLicense({ polarOrderId: paidOrder().id })

    await expect(revoke()).rejects.toThrow(ERROR_CODES.FORBIDDEN)
    await expect(heldStatus()).resolves.toBe(LICENSE_STATUS.ACTIVE)
  })
})
