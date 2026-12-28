import { env } from "cloudflare:workers"

import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LICENSE } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { upgradeMetadata } from "~/src/modules/license/license.utils"
import { endLicenseOrder } from "~/src/modules/license/use-cases/end-license-order"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import type { Order } from "~/src/modules/order/order.types"
import { user } from "~/src/modules/user/user.schema"

import { createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf } from "~/src/lib/testing/mocks/polar"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

const BUYER = { email: "ended@example.test", id: "ended-owner" }

const NOTICES = {
  [LICENSE.STATUS.REFUNDED]: { purpose: LICENSE.EMAIL_PURPOSE.REFUND_NOTICE, upgrade: LICENSE.EMAIL_PURPOSE.UPGRADE_REFUND_NOTICE },
  [LICENSE.STATUS.REVOKED]: { purpose: LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE, upgrade: LICENSE.EMAIL_PURPOSE.UPGRADE_REVOCATION_NOTICE },
}

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

const idempotencyKey = ({ orderId, purpose }: { readonly orderId: Order["select"]["id"]; readonly purpose: string }): string =>
  `${purpose}/${createHash("sha256").update(orderId).digest("hex")}`

const holdCompleteUpgrade = async () => {
  const order = createPolarOrder({ externalCustomerId: BUYER.id, productId: env.POLAR_PRODUCT_ID_CORE })
  const grant = grantPolarLicenseKey({ order, productId: env.POLAR_PRODUCT_ID_COMPLETE })
  await db.insert(license).values({
    id: crypto.randomUUID(),
    polarCustomerId: order.customer_id,
    polarLicenseKeyId: polarLicenseKeyOf(grant).id,
    polarOrderId: order.id,
    tier: LICENSE.TIER.COMPLETE,
    userId: BUYER.id,
  })
  const upgrade = createPolarOrder({
    externalCustomerId: BUYER.id,
    overrides: { metadata: upgradeMetadata({ order: order.id, tier: LICENSE.TIER.CORE }) },
    productId: env.POLAR_PRODUCT_ID_COMPLETE,
  })

  return { grant, order, upgrade }
}

const revokedOrders = () => db.select({ polarOrderId: revokedLicenseOrder.polarOrderId }).from(revokedLicenseOrder)

beforeEach(async () => {
  await db.delete(license)
  await db.delete(revokedLicenseOrder)
  await db.delete(user)
  await db.insert(user).values({ ...BUYER, name: "Buyer" })
})

describe(endLicenseOrder, () => {
  it.each(LICENSE.REVOKED_STATUSES)("marks the licence bought with the order %s, records the order and tells the buyer", async (status) => {
    const { order } = await holdCompleteUpgrade()

    await endLicenseOrder({ polarOrderId: order.id, recipient: BUYER, status })

    await expect(getLicense(BUYER.id)).resolves.toMatchObject({ polarOrderId: order.id, status })
    await expect(revokedOrders()).resolves.toStrictEqual([{ polarOrderId: order.id }])
    expect(getSentEmails(BUYER.email).map(({ idempotencyKey: key }) => key)).toStrictEqual([
      idempotencyKey({ orderId: order.id, purpose: NOTICES[status].purpose }),
    ])
  })

  it.each(LICENSE.REVOKED_STATUSES)(
    "puts the licence back on the earlier tier and machine limit when its upgrade order ends %s, records the order and tells the buyer",
    async (status) => {
      const { grant, order, upgrade } = await holdCompleteUpgrade()

      await endLicenseOrder({ polarOrderId: upgrade.id, recipient: BUYER, status })

      await expect(getLicense(BUYER.id)).resolves.toMatchObject({
        polarOrderId: order.id,
        status: LICENSE.STATUS.ACTIVE,
        tier: LICENSE.TIER.CORE,
      })
      expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE])
      await expect(revokedOrders()).resolves.toStrictEqual([{ polarOrderId: upgrade.id }])
      expect(getSentEmails(BUYER.email).map(({ idempotencyKey: key }) => key)).toStrictEqual([
        idempotencyKey({ orderId: upgrade.id, purpose: NOTICES[status].upgrade }),
      ])
    },
  )

  it("records an order that bought neither the licence nor an upgrade of it, and changes nothing else", async () => {
    await holdCompleteUpgrade()
    const other = createPolarOrder({ externalCustomerId: BUYER.id, productId: env.POLAR_PRODUCT_ID_AGENCY })

    await endLicenseOrder({ polarOrderId: other.id, recipient: BUYER, status: LICENSE.STATUS.REVOKED })

    await expect(getLicense(BUYER.id)).resolves.toMatchObject({ status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.COMPLETE })
    await expect(revokedOrders()).resolves.toStrictEqual([{ polarOrderId: other.id }])
    expect(getSentEmails(BUYER.email)).toStrictEqual([])
  })
})
