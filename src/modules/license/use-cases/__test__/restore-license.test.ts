import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { LICENSE } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { upgradeMetadata } from "~/src/modules/license/license.utils"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { restoreLicense } from "~/src/modules/license/use-cases/restore-license"
import type { Order } from "~/src/modules/order/order.types"
import { user } from "~/src/modules/user/user.schema"

import { createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf, revokePolarLicenseKey } from "~/src/lib/testing/mocks/polar"

const USER_ID = "restore-owner"

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

const revokedKey = (productId: string = env.POLAR_PRODUCT_ID_CORE) => {
  const order = createPolarOrder({ externalCustomerId: USER_ID, productId })
  const grant = revokePolarLicenseKey(grantPolarLicenseKey({ order }))

  return { grant, licenseKeyId: polarLicenseKeyOf(grant).id, orderId: order.id }
}

const upgradeOf = ({
  orderId,
  status = POLAR.ORDER_STATUS.PAID,
}: {
  readonly orderId: Order["select"]["id"]
  readonly status?: models.OrderStatus
}) =>
  createPolarOrder({
    externalCustomerId: USER_ID,
    overrides: { metadata: upgradeMetadata({ order: orderId, tier: LICENSE.TIER.CORE }), status },
    productId: env.POLAR_PRODUCT_ID_COMPLETE,
  })

const forgetRevocation = async (polarOrderId: string): Promise<void> => {
  await db.insert(revokedLicenseOrder).values({ polarOrderId, userId: USER_ID })
}

const holdLicense = async ({
  polarLicenseKeyId,
  polarOrderId,
  status,
}: Pick<License["insert"], "polarLicenseKeyId" | "polarOrderId" | "status">): Promise<void> => {
  await db.insert(license).values({
    id: crypto.randomUUID(),
    polarCustomerId: "cus_1",
    polarLicenseKeyId,
    polarOrderId,
    status,
    tier: LICENSE.TIER.CORE,
    userId: USER_ID,
  })
}

const revokedOrders = () => db.select({ polarOrderId: revokedLicenseOrder.polarOrderId }).from(revokedLicenseOrder)

beforeEach(async () => {
  await db.delete(license)
  await db.delete(revokedLicenseOrder)
  await db.delete(user)
  await db.insert(user).values({ email: "restore@example.test", id: USER_ID, name: "Buyer" })
})

describe(restoreLicense, () => {
  it.each([LICENSE.STATUS.ACTIVE, LICENSE.STATUS.REVOKED] as const)(
    "makes a %s licence's key work again in Polar and the licence active, and forgets the revoked order",
    async (status) => {
      const { grant, licenseKeyId, orderId } = revokedKey()
      await holdLicense({ polarLicenseKeyId: licenseKeyId, polarOrderId: orderId, status })
      await db.insert(revokedLicenseOrder).values({ polarOrderId: orderId, userId: USER_ID })

      await restoreLicense({ polarOrderId: orderId, userId: USER_ID })

      expect(polarLicenseKeyOf(grant).status).toBe(POLAR.LICENSE_KEY_STATUS.GRANTED)
      await expect(getLicense(USER_ID)).resolves.toMatchObject({ polarOrderId: orderId, status: LICENSE.STATUS.ACTIVE })
      await expect(revokedOrders()).resolves.toStrictEqual([])
    },
  )

  it("leaves a refunded licence and its revoked key alone", async () => {
    const { grant, licenseKeyId, orderId } = revokedKey()
    await holdLicense({ polarLicenseKeyId: licenseKeyId, polarOrderId: orderId, status: LICENSE.STATUS.REFUNDED })

    await restoreLicense({ polarOrderId: orderId, userId: USER_ID })

    expect(polarLicenseKeyOf(grant).status).toBe(POLAR.LICENSE_KEY_STATUS.REVOKED)
    await expect(getLicense(USER_ID)).resolves.toMatchObject({ status: LICENSE.STATUS.REFUNDED })
  })

  it("leaves the licence alone when the order is not the licence's or the account has none", async () => {
    const held = revokedKey()
    const other = revokedKey()

    await restoreLicense({ polarOrderId: held.orderId, userId: USER_ID })
    await holdLicense({ polarLicenseKeyId: held.licenseKeyId, polarOrderId: held.orderId, status: LICENSE.STATUS.REVOKED })
    await restoreLicense({ polarOrderId: other.orderId, userId: USER_ID })

    expect(polarLicenseKeyOf(held.grant).status).toBe(POLAR.LICENSE_KEY_STATUS.REVOKED)
    expect(polarLicenseKeyOf(other.grant).status).toBe(POLAR.LICENSE_KEY_STATUS.REVOKED)
    await expect(getLicense(USER_ID)).resolves.toMatchObject({ status: LICENSE.STATUS.REVOKED })
  })

  it("forgets the revoked order of an earlier purchase, and leaves the licence that the buyer holds since alone", async () => {
    const earlier = revokedKey()
    const held = revokedKey()
    await holdLicense({ polarLicenseKeyId: held.licenseKeyId, polarOrderId: held.orderId, status: LICENSE.STATUS.REFUNDED })
    await forgetRevocation(earlier.orderId)
    await forgetRevocation(held.orderId)

    await restoreLicense({ polarOrderId: earlier.orderId, userId: USER_ID })

    await expect(getLicense(USER_ID)).resolves.toMatchObject({ polarOrderId: held.orderId, status: LICENSE.STATUS.REFUNDED })
    await expect(revokedOrders()).resolves.toStrictEqual([{ polarOrderId: held.orderId }])
  })

  it("leaves a licence alone whose key Polar has not issued yet", async () => {
    const { orderId } = revokedKey()
    await holdLicense({ polarLicenseKeyId: null, polarOrderId: orderId, status: LICENSE.STATUS.REVOKED })

    await restoreLicense({ polarOrderId: orderId, userId: USER_ID })

    await expect(getLicense(USER_ID)).resolves.toMatchObject({ polarLicenseKeyId: null, status: LICENSE.STATUS.REVOKED })
  })

  it("gives the key back the machine limit of the licence's tier", async () => {
    const { grant, licenseKeyId, orderId } = revokedKey(env.POLAR_PRODUCT_ID_COMPLETE)
    await holdLicense({ polarLicenseKeyId: licenseKeyId, polarOrderId: orderId, status: LICENSE.STATUS.REVOKED })

    await restoreLicense({ polarOrderId: orderId, userId: USER_ID })

    expect(polarLicenseKeyOf(grant)).toMatchObject({
      limit_activations: LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE],
      status: POLAR.LICENSE_KEY_STATUS.GRANTED,
    })
  })

  it("applies an upgrade again whose order the seller won back, with the higher tier's machine limit", async () => {
    const order = createPolarOrder({ externalCustomerId: USER_ID, productId: env.POLAR_PRODUCT_ID_CORE })
    const grant = grantPolarLicenseKey({ order })
    await holdLicense({ polarLicenseKeyId: polarLicenseKeyOf(grant).id, polarOrderId: order.id, status: LICENSE.STATUS.ACTIVE })
    const upgrade = upgradeOf({ orderId: order.id })
    await forgetRevocation(upgrade.id)

    await restoreLicense({ polarOrderId: upgrade.id, userId: USER_ID })

    await expect(getLicense(USER_ID)).resolves.toMatchObject({
      polarOrderId: order.id,
      status: LICENSE.STATUS.ACTIVE,
      tier: LICENSE.TIER.COMPLETE,
    })
    expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.COMPLETE])
    await expect(revokedOrders()).resolves.toStrictEqual([])
  })

  it.each([
    {
      order: "a refunded upgrade, whose order stays revoked",
      stillRevoked: 1,
      upgrade: (orderId: string) => upgradeOf({ orderId, status: POLAR.ORDER_STATUS.REFUNDED }),
    },
    {
      order: "an upgrade of another licence, whose order counts as paid again",
      stillRevoked: 0,
      upgrade: () => upgradeOf({ orderId: "another-order" }),
    },
  ])("leaves the licence on its tier for $order", async ({ stillRevoked, upgrade }) => {
    const order = createPolarOrder({ externalCustomerId: USER_ID, productId: env.POLAR_PRODUCT_ID_CORE })
    await holdLicense({
      polarLicenseKeyId: polarLicenseKeyOf(grantPolarLicenseKey({ order })).id,
      polarOrderId: order.id,
      status: LICENSE.STATUS.ACTIVE,
    })
    const { id } = upgrade(order.id)
    await forgetRevocation(id)

    await restoreLicense({ polarOrderId: id, userId: USER_ID })

    await expect(getLicense(USER_ID)).resolves.toMatchObject({ tier: LICENSE.TIER.CORE })
    await expect(db.$count(revokedLicenseOrder)).resolves.toBe(stillRevoked)
  })
})
