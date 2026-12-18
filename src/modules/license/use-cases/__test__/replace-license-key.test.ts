import { env } from "cloudflare:workers"

import { eq } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { seedPolarLicenseKey } from "~/src/platform/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_LICENSE_KEY_STATUS } from "~/src/integrations/polar/polar.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { LICENSE_STATUS, LICENSE_TIER, type LicenseStatus } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { replaceLicenseKeyMutation } from "~/src/modules/license/use-cases/replace-license-key"
import { user } from "~/src/modules/user/user.schema"

const OWNER_ID = "01900000-0000-7000-8000-0000000000c5"
const LICENSE_KEY_ID = "lk_replace-owner"
const OLD_KEY = "SAASY-OLD0-0000-0001"
const ACTIVATION = { createdAt: "2026-11-01T10:00:00.000Z", id: "7c1e4b2a-3d5f-4a6b-8c9d-0e1f2a3b4cc5", label: "Studio Mac" }

const signIn = (emailVerified = true): void => {
  const session = createAuthSessionFixture({ userId: OWNER_ID })
  vi.spyOn(auth.api, "getSession").mockResolvedValue({ ...session, user: { ...session.user, emailVerified } })
}

const holdLicense = async ({
  polarLicenseKeyId = LICENSE_KEY_ID,
  status = LICENSE_STATUS.ACTIVE,
}: { polarLicenseKeyId?: string | null; status?: LicenseStatus } = {}): Promise<void> => {
  await db.insert(license).values({
    id: crypto.randomUUID(),
    key: OLD_KEY,
    polarCustomerId: "cus_replace",
    polarLicenseKeyId,
    polarOrderId: "ord_replace",
    status,
    tier: LICENSE_TIER.CORE,
    userId: OWNER_ID,
  })
}

const storedKey = async (): Promise<string | null | undefined> => {
  const [row] = await db.select({ key: license.key }).from(license).where(eq(license.userId, OWNER_ID))

  return row?.key
}

const auditActions = () => db.select({ action: auditLog.action, actorId: auditLog.actorId, targetId: auditLog.targetId }).from(auditLog)

beforeEach(async () => {
  await db.delete(auditLog)
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: "owner@example.test", id: OWNER_ID, name: "Owner" })
  seedPolarLicenseKey({
    activations: [ACTIVATION],
    externalCustomerId: OWNER_ID,
    key: OLD_KEY,
    licenseKeyId: LICENSE_KEY_ID,
    productId: env.POLAR_PRODUCT_ID_CORE,
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("replaceLicenseKey", () => {
  it("gives the licence a new key in Polar and here, keeps its machines and records who replaced it", async () => {
    signIn()
    await holdLicense()

    const { key } = await executeMutation({ options: replaceLicenseKeyMutation, variables: undefined })

    expect(key).not.toBe(OLD_KEY)
    expect(await storedKey()).toBe(key)
    const polarKey = await polar.licenseKeys.get(LICENSE_KEY_ID)
    expect(polarKey.key).toBe(key)
    expect(polarKey.activations.map(({ id }) => id)).toStrictEqual([ACTIVATION.id])
    expect(await auditActions()).toStrictEqual([{ action: AUDIT_LOG_ACTION.REPLACE_LICENSE_KEY, actorId: OWNER_ID, targetId: OWNER_ID }])
  })

  it("refuses an account whose email address is not confirmed, which cannot see the key either", async () => {
    signIn(false)
    await holdLicense()

    await expect(executeMutation({ options: replaceLicenseKeyMutation, variables: undefined })).rejects.toThrow(ERROR_CODES.FORBIDDEN)
    expect(await storedKey()).toBe(OLD_KEY)
  })

  it.each([
    { held: undefined, when: "the account holds no licence" },
    { held: { status: LICENSE_STATUS.REFUNDED }, when: "the licence was refunded" },
    { held: { polarLicenseKeyId: null }, when: "Polar has not issued the key yet" },
  ] as const)("finds nothing to replace when $when", async ({ held }) => {
    signIn()
    if (held !== undefined) {
      await holdLicense(held)
    }

    await expect(executeMutation({ options: replaceLicenseKeyMutation, variables: undefined })).rejects.toThrow(ERROR_CODES.NOT_FOUND)
    expect(await auditActions()).toStrictEqual([])
  })

  it("says the key cannot be replaced when Polar refuses to rotate it, and keeps the stored key", async () => {
    signIn()
    await holdLicense()
    await polar.licenseKeys.update(LICENSE_KEY_ID, { status: POLAR_LICENSE_KEY_STATUS.REVOKED })

    await expect(executeMutation({ options: replaceLicenseKeyMutation, variables: undefined })).rejects.toThrow(ERROR_CODES.CONFLICT)
    expect(await storedKey()).toBe(OLD_KEY)
    expect(takeProviderRefusals()).toStrictEqual([
      expect.stringContaining(`the license key ${LICENSE_KEY_ID} is ${POLAR_LICENSE_KEY_STATUS.REVOKED}`),
    ])
  })

  it("passes on any other Polar failure", async () => {
    signIn()
    await holdLicense({ polarLicenseKeyId: "lk_unknown-to-polar" })
    vi.spyOn(console, "error").mockReturnValue()

    await expect(executeMutation({ options: replaceLicenseKeyMutation, variables: undefined })).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR)
  })

  it("refuses a signed-out caller", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null)

    await expect(executeMutation({ options: replaceLicenseKeyMutation, variables: undefined })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
