import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf } from "~/src/platform/testing/mocks/polar"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { MILLISECONDS_PER_DAY } from "~/src/modules/_core/constants/time"
import { LICENSE_STATUS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"
import { attachLicenseKey } from "~/src/modules/license/use-cases/attach-license-key"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { grantLicense } from "~/src/modules/license/use-cases/grant-license"
import { revokeLicense } from "~/src/modules/license/use-cases/revoke-license"
import { user } from "~/src/modules/user/user.schema"

const USER_ID = "key-owner"

const createdAt = (offsetMs: number): string => new Date(Date.now() + offsetMs).toISOString()

const purchase = () => {
  const order = createPolarOrder({ externalCustomerId: USER_ID, productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE] })
  const licenseKey = polarLicenseKeyOf(grantPolarLicenseKey({ order }))

  return {
    grant: { polarLicenseKeyId: licenseKey.id, polarOrderId: order.id, userId: USER_ID },
    licenseKey,
    paid: {
      polarCustomerId: order.customer_id,
      polarOrderId: order.id,
      purchaseCreatedAt: new Date(order.created_at),
      tier: LICENSE_TIER.CORE,
      userId: USER_ID,
      withdrawalConsentAt: undefined,
    },
  }
}

beforeEach(async () => {
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: "key@example.test", id: USER_ID, name: "Buyer" })
})

afterEach(() => vi.restoreAllMocks())

describe("attach-license-key", () => {
  it("rejects an early grant and attaches its retry after the order arrives", async () => {
    const { grant, licenseKey, paid } = purchase()

    await expect(attachLicenseKey(grant)).rejects.toThrow("The license purchase has not been recorded yet")

    await grantLicense(paid)
    await attachLicenseKey(grant)

    await expect(getLicense(USER_ID)).resolves.toMatchObject({ key: licenseKey.key, polarLicenseKeyId: licenseKey.id })
  })

  it("waits for a newer order instead of attaching its key to the old purchase", async () => {
    const { paid } = purchase()
    await grantLicense(paid)
    const newer = createPolarOrder({
      externalCustomerId: USER_ID,
      overrides: { created_at: createdAt(MILLISECONDS_PER_DAY) },
      productId: POLAR_PRODUCT_IDS[LICENSE_TIER.COMPLETE],
    })
    const { id: newerKeyId } = polarLicenseKeyOf(grantPolarLicenseKey({ order: newer }))

    await expect(attachLicenseKey({ polarLicenseKeyId: newerKeyId, polarOrderId: newer.id, userId: USER_ID })).rejects.toThrow(
      "The license purchase has not been recorded yet",
    )
    await expect(getLicense(USER_ID)).resolves.toMatchObject({ key: null, polarOrderId: paid.polarOrderId })
  })

  it("ignores older grants and grants for a revoked purchase", async () => {
    const { grant, paid } = purchase()
    await grantLicense(paid)
    const older = createPolarOrder({
      externalCustomerId: USER_ID,
      overrides: { created_at: createdAt(-MILLISECONDS_PER_DAY) },
      productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE],
    })
    const { id: olderKeyId } = polarLicenseKeyOf(grantPolarLicenseKey({ order: older }))

    await attachLicenseKey({ polarLicenseKeyId: olderKeyId, polarOrderId: older.id, userId: USER_ID })
    await revokeLicense({ polarOrderId: paid.polarOrderId, status: LICENSE_STATUS.REVOKED, userId: USER_ID })
    const polarRequests = vi.spyOn(globalThis, "fetch")
    await attachLicenseKey(grant)

    expect(polarRequests).not.toHaveBeenCalled()
    await expect(getLicense(USER_ID)).resolves.toMatchObject({ key: null, status: LICENSE_STATUS.REVOKED })
  })

  it("acknowledges the key of a purchase refunded before it was recorded, without asking Polar for the order", async () => {
    const { grant } = purchase()
    await revokeLicense({ polarOrderId: grant.polarOrderId, status: LICENSE_STATUS.REFUNDED, userId: USER_ID })
    const polarRequests = vi.spyOn(globalThis, "fetch")

    await expect(attachLicenseKey(grant)).resolves.toBeUndefined()

    expect(polarRequests).not.toHaveBeenCalled()
    await expect(getLicense(USER_ID)).resolves.toBeUndefined()
  })

  it("acknowledges a key that another product's order grants, without a log, and leaves the key as Polar issued it", async () => {
    const order = createPolarOrder({
      externalCustomerId: USER_ID,
      overrides: { product_id: crypto.randomUUID() },
      productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE],
    })
    const grant = grantPolarLicenseKey({ order, productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE] })
    const licenseKey = polarLicenseKeyOf(grant)
    const consoleError = vi.spyOn(console, "error")

    await expect(attachLicenseKey({ polarLicenseKeyId: licenseKey.id, polarOrderId: order.id, userId: USER_ID })).resolves.toBeUndefined()

    expect(consoleError).not.toHaveBeenCalled()
    expect(polarLicenseKeyOf(grant)).toStrictEqual(licenseKey)
    await expect(getLicense(USER_ID)).resolves.toBeUndefined()
  })

  it("acknowledges a key for an order without a product", async () => {
    const order = createPolarOrder({
      externalCustomerId: USER_ID,
      overrides: { product: null, product_id: null },
      productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE],
    })
    const { id: licenseKeyId } = polarLicenseKeyOf(grantPolarLicenseKey({ order, productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE] }))
    vi.spyOn(console, "error").mockReturnValue()

    await expect(attachLicenseKey({ polarLicenseKeyId: licenseKeyId, polarOrderId: order.id, userId: USER_ID })).resolves.toBeUndefined()
    await expect(getLicense(USER_ID)).resolves.toBeUndefined()
  })
})
