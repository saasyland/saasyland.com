import { env } from "cloudflare:workers"

import { eq } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { POLAR_API, seedPolarLicenseKey } from "~/src/platform/testing/mocks/polar"
import { fetchFromProviders, takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_LICENSE_KEY_STATUS } from "~/src/integrations/polar/polar.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { LICENSE_KEY_REPLACEMENT_LOCK, LICENSE_STATUS, LICENSE_TIER, type LicenseStatus } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { replaceLicenseKeyMutation } from "~/src/modules/license/use-cases/replace-license-key"
import { countRequest, releaseRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"
import { lockCounter } from "~/src/modules/rate-limit/rate-limit.lock"
import { user } from "~/src/modules/user/user.schema"

import { wait } from "~/src/lib/duration"
import { attemptAsync } from "~/src/lib/result"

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

const ROTATION = new URLPattern({ pathname: POLAR_API.LICENSE_KEY_ROTATION })
const SECOND_REQUEST_GRACE_MS = 200

const answerRotationsLastFirst = (): { readonly rotations: () => number } => {
  const held: Promise<Response>[] = []
  const { promise: bothArrived, resolve } = Promise.withResolvers<void>()
  vi.stubGlobal("fetch", async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const request = new Request(input, init)

    if (!ROTATION.test(request.url)) {
      return fetchFromProviders(request)
    }

    const answer = fetchFromProviders(request)
    held.push(answer)

    if (held.length > 1) {
      resolve()

      return answer
    }

    await Promise.race([bothArrived, wait(SECOND_REQUEST_GRACE_MS)])
    await Promise.all(held)

    return answer
  })

  return { rotations: () => held.length }
}

const LOCK = lockCounter({ id: LICENSE_KEY_ID, lock: LICENSE_KEY_REPLACEMENT_LOCK })

const replaceWhileLocked = async (meanwhile: () => Promise<void>) => {
  await countRequest(LOCK)
  vi.useFakeTimers({ toFake: ["setTimeout"] })
  const replacement = attemptAsync(() => executeMutation({ options: replaceLicenseKeyMutation, variables: undefined }))
  await vi.advanceTimersByTimeAsync(LICENSE_KEY_REPLACEMENT_LOCK.POLL_MS)
  await meanwhile()
  await vi.runAllTimersAsync()

  return replacement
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
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("replaceLicenseKey", () => {
  it("gives the licence a new key in Polar and here, keeps its machines and records who replaced it", async () => {
    signIn()
    await holdLicense()

    const { key } = await executeMutation({ options: replaceLicenseKeyMutation, variables: undefined })

    expect(key).not.toBe(OLD_KEY)
    await expect(storedKey()).resolves.toBe(key)

    const polarKey = await polar.licenseKeys.get(LICENSE_KEY_ID)

    expect(polarKey.key).toBe(key)
    expect(polarKey.activations.map(({ id }) => id)).toStrictEqual([ACTIVATION.id])
    await expect(auditActions()).resolves.toStrictEqual([
      { action: AUDIT_LOG_ACTION.REPLACE_LICENSE_KEY, actorId: OWNER_ID, targetId: OWNER_ID },
    ])
  })

  it("replaces the key once when Replace key is pressed twice, and keeps the key Polar holds", async () => {
    signIn()
    await holdLicense()
    const { rotations } = answerRotationsLastFirst()

    const [first, second] = await Promise.all([
      executeMutation({ options: replaceLicenseKeyMutation, variables: undefined }),
      executeMutation({ options: replaceLicenseKeyMutation, variables: undefined }),
    ])

    const polarKey = await polar.licenseKeys.get(LICENSE_KEY_ID)

    expect(rotations()).toBe(1)
    expect([first.key, second.key, await storedKey()]).toStrictEqual([polarKey.key, polarKey.key, polarKey.key])
    await expect(auditActions()).resolves.toHaveLength(1)
  })

  it("answers CONFLICT and keeps the key while another replacement holds it for the whole wait", async () => {
    signIn()
    await holdLicense()

    await expect(replaceWhileLocked(() => Promise.resolve())).resolves.toMatchObject({ error: { code: ERROR_CODES.CONFLICT }, ok: false })

    await expect(storedKey()).resolves.toBe(OLD_KEY)
  })

  it("answers NOT_FOUND when the licence lost its key while it waited for another replacement", async () => {
    signIn()
    await holdLicense()

    const replacement = await replaceWhileLocked(async () => {
      await db.update(license).set({ key: null, polarLicenseKeyId: null }).where(eq(license.userId, OWNER_ID))
      await releaseRateLimit(LOCK.key)
    })

    expect(replacement).toMatchObject({ error: { code: ERROR_CODES.NOT_FOUND }, ok: false })

    const polarKey = await polar.licenseKeys.get(LICENSE_KEY_ID)

    expect(polarKey.key).toBe(OLD_KEY)
  })

  it("refuses an account whose email address is not confirmed, which cannot see the key either", async () => {
    signIn(false)
    await holdLicense()

    await expect(executeMutation({ options: replaceLicenseKeyMutation, variables: undefined })).rejects.toThrow(ERROR_CODES.FORBIDDEN)
    await expect(storedKey()).resolves.toBe(OLD_KEY)
  })

  it.each([
    { arrange: () => Promise.resolve(), when: "the account holds no licence" },
    { arrange: () => holdLicense({ status: LICENSE_STATUS.REFUNDED }), when: "the licence was refunded" },
    { arrange: () => holdLicense({ polarLicenseKeyId: null }), when: "Polar has not issued the key yet" },
  ] as const)("finds nothing to replace when $when", async ({ arrange }) => {
    signIn()
    await arrange()

    await expect(executeMutation({ options: replaceLicenseKeyMutation, variables: undefined })).rejects.toThrow(ERROR_CODES.NOT_FOUND)
    await expect(auditActions()).resolves.toStrictEqual([])
  })

  it("says the key cannot be replaced when Polar refuses to rotate it, and keeps the stored key", async () => {
    signIn()
    await holdLicense()
    await polar.licenseKeys.update(LICENSE_KEY_ID, { status: POLAR_LICENSE_KEY_STATUS.REVOKED })

    await expect(executeMutation({ options: replaceLicenseKeyMutation, variables: undefined })).rejects.toThrow(ERROR_CODES.CONFLICT)
    await expect(storedKey()).resolves.toBe(OLD_KEY)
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
