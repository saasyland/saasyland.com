import { env } from "cloudflare:workers"

import { beforeEach, expect, it, vi } from "vite-plus/test"

import { createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf, revokePolarLicenseKey } from "~/src/platform/testing/mocks/polar"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_LICENSE_KEY_STATUS } from "~/src/integrations/polar/polar.constants"

import { LICENSE_STATUS, LICENSE_TIER, type LicenseStatus } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { restoreLicense } from "~/src/modules/license/use-cases/restore-license"
import { user } from "~/src/modules/user/user.schema"

const USER_ID = "restore-owner"

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

const revokedKey = () => {
  const order = createPolarOrder({ externalCustomerId: USER_ID, productId: env.POLAR_PRODUCT_ID_CORE })
  const grant = revokePolarLicenseKey(grantPolarLicenseKey(order))

  return { grant, licenseKeyId: polarLicenseKeyOf(grant).id, orderId: order.id }
}

const holdLicense = async (polarOrderId: string, polarLicenseKeyId: string | null, status: LicenseStatus): Promise<void> => {
  await db.insert(license).values({
    id: crypto.randomUUID(),
    polarCustomerId: "cus_1",
    polarLicenseKeyId,
    polarOrderId,
    status,
    tier: LICENSE_TIER.CORE,
    userId: USER_ID,
  })
}

const revokedOrders = () => db.select({ polarOrderId: revokedLicenseOrder.polarOrderId }).from(revokedLicenseOrder)

beforeEach(async () => {
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: "restore@example.test", id: USER_ID, name: "Buyer" })
})

it.each([LICENSE_STATUS.ACTIVE, LICENSE_STATUS.REVOKED] as const)(
  "makes a %s licence's key work again in Polar and the licence active, and forgets the revoked order",
  async (status) => {
    const { grant, licenseKeyId, orderId } = revokedKey()
    await holdLicense(orderId, licenseKeyId, status)
    await db.insert(revokedLicenseOrder).values({ polarOrderId: orderId, userId: USER_ID })

    await restoreLicense({ polarOrderId: orderId, userId: USER_ID })

    expect(polarLicenseKeyOf(grant).status).toBe(POLAR_LICENSE_KEY_STATUS.GRANTED)
    expect(await getLicense(USER_ID)).toMatchObject({ polarOrderId: orderId, status: LICENSE_STATUS.ACTIVE })
    expect(await revokedOrders()).toStrictEqual([])
  },
)

it("leaves a refunded licence and its revoked key alone", async () => {
  const { grant, licenseKeyId, orderId } = revokedKey()
  await holdLicense(orderId, licenseKeyId, LICENSE_STATUS.REFUNDED)

  await restoreLicense({ polarOrderId: orderId, userId: USER_ID })

  expect(polarLicenseKeyOf(grant).status).toBe(POLAR_LICENSE_KEY_STATUS.REVOKED)
  expect(await getLicense(USER_ID)).toMatchObject({ status: LICENSE_STATUS.REFUNDED })
})

it("leaves the licence alone when the order is not the licence's or the account has none", async () => {
  const held = revokedKey()
  const other = revokedKey()

  await restoreLicense({ polarOrderId: held.orderId, userId: USER_ID })
  await holdLicense(held.orderId, held.licenseKeyId, LICENSE_STATUS.REVOKED)
  await restoreLicense({ polarOrderId: other.orderId, userId: USER_ID })

  expect(polarLicenseKeyOf(held.grant).status).toBe(POLAR_LICENSE_KEY_STATUS.REVOKED)
  expect(polarLicenseKeyOf(other.grant).status).toBe(POLAR_LICENSE_KEY_STATUS.REVOKED)
  expect(await getLicense(USER_ID)).toMatchObject({ status: LICENSE_STATUS.REVOKED })
})

it("leaves a licence alone whose key Polar has not issued yet", async () => {
  const { orderId } = revokedKey()
  await holdLicense(orderId, null, LICENSE_STATUS.REVOKED)

  await restoreLicense({ polarOrderId: orderId, userId: USER_ID })

  expect(await getLicense(USER_ID)).toMatchObject({ polarLicenseKeyId: null, status: LICENSE_STATUS.REVOKED })
})
