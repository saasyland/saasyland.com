import { env } from "cloudflare:workers"

import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { auditEntries } from "~/src/modules/audit-log/__test__/fixtures/audit-entries"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { revokeUserLicenseMutation } from "~/src/modules/license/use-cases/revoke-user-license"
import { user } from "~/src/modules/user/user.schema"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"
import { createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf } from "~/src/lib/testing/mocks/polar"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

const ADMIN_ID = "01900000-0000-7000-8000-0000000000b1"
const HOLDER_ID = "01900000-0000-7000-8000-0000000000b2"
const HOLDER_EMAIL = "holder@example.test"

const revoke = (userId = HOLDER_ID) => executeMutation({ options: revokeUserLicenseMutation, variables: { userId } })

const paidOrder = () => createPolarOrder({ externalCustomerId: HOLDER_ID, productId: env.POLAR_PRODUCT_ID_COMPLETE })

const holdLicense = (fields: Partial<License["insert"]> = {}) =>
  db.insert(license).values({
    id: crypto.randomUUID(),
    polarCustomerId: "cus_holder",
    tier: LICENSE.TIER.COMPLETE,
    userId: HOLDER_ID,
    ...fields,
  })

const heldStatus = async () => {
  const [row] = await db.select({ status: license.status }).from(license).where(eq(license.userId, HOLDER_ID))

  return row?.status
}

const revocationNotices = () =>
  getSentEmails(HOLDER_EMAIL).filter(
    ({ idempotencyKey }) => idempotencyKey?.startsWith(`${LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE}/`) === true,
  )

const signIn = (role: string = AUTH.ROLE.ADMIN): void => {
  signInAs({ id: ADMIN_ID, role })
}

beforeEach(async () => {
  await db.delete(auditLog)
  await db.delete(revokedLicenseOrder)
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: HOLDER_EMAIL, id: HOLDER_ID, name: "Holder" })
  signIn()
})

describe("revokeUserLicense", () => {
  it("revokes the key in Polar, ends the licence for its order, tells the holder and records who revoked it", async () => {
    const order = paidOrder()
    const licenseKey = polarLicenseKeyOf(grantPolarLicenseKey({ order }))
    await holdLicense({ key: licenseKey.key, polarLicenseKeyId: licenseKey.id, polarOrderId: order.id })

    await expect(revoke()).resolves.toStrictEqual({ email: HOLDER_EMAIL })

    const { status } = await polar.licenseKeys.get(licenseKey.id)

    expect(status).toBe(POLAR.LICENSE_KEY_STATUS.REVOKED)
    await expect(heldStatus()).resolves.toBe(LICENSE.STATUS.REVOKED)
    await expect(db.select().from(revokedLicenseOrder)).resolves.toStrictEqual([{ polarOrderId: order.id, userId: HOLDER_ID }])
    expect(revocationNotices()).toHaveLength(1)
    await expect(auditEntries()).resolves.toStrictEqual([
      { action: AUDIT_LOG.ACTION.REVOKE_LICENSE, actorId: ADMIN_ID, targetId: HOLDER_ID },
    ])
  })

  it("ends a licence whose key Polar has not issued yet without asking Polar for it", async () => {
    const order = paidOrder()
    await holdLicense({ polarOrderId: order.id })

    await revoke()

    await expect(heldStatus()).resolves.toBe(LICENSE.STATUS.REVOKED)
    expect(revocationNotices()).toHaveLength(1)
  })

  it.each([
    { arrange: () => Promise.resolve(), when: "the account holds no licence" },
    { arrange: () => holdLicense({ polarOrderId: "ord_refunded", status: LICENSE.STATUS.REFUNDED }), when: "the licence was refunded" },
    { arrange: () => holdLicense({ polarOrderId: null }), when: "the licence has no order" },
  ])("answers NOT_FOUND when $when", async ({ arrange }) => {
    await arrange()

    await expect(revoke()).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    await expect(auditEntries()).resolves.toStrictEqual([])
  })

  it("refuses an editor, who may not revoke licences", async () => {
    signIn(AUTH.ROLE.EDITOR)
    await holdLicense({ polarOrderId: paidOrder().id })

    await expect(revoke()).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
    await expect(heldStatus()).resolves.toBe(LICENSE.STATUS.ACTIVE)
  })
})
