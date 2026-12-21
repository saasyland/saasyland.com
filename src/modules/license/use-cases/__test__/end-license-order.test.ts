import { env } from "cloudflare:workers"

import { createHash } from "node:crypto"
import { beforeEach, expect, it, vi } from "vite-plus/test"

import { createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf } from "~/src/platform/testing/mocks/polar"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import {
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_EMAIL_PURPOSE,
  LICENSE_STATUS,
  LICENSE_TIER,
  REVOKED_LICENSE_STATUSES,
} from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { upgradeMetadata } from "~/src/modules/license/license.upgrades"
import { endLicenseOrder } from "~/src/modules/license/use-cases/end-license-order"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { user } from "~/src/modules/user/user.schema"

const BUYER = { email: "ended@example.test", id: "ended-owner" }

const NOTICES = {
  [LICENSE_STATUS.REFUNDED]: { purpose: LICENSE_EMAIL_PURPOSE.REFUND_NOTICE, upgrade: LICENSE_EMAIL_PURPOSE.UPGRADE_REFUND_NOTICE },
  [LICENSE_STATUS.REVOKED]: { purpose: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE, upgrade: LICENSE_EMAIL_PURPOSE.UPGRADE_REVOCATION_NOTICE },
}

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

const idempotencyKey = ({ orderId, purpose }: { readonly orderId: string; readonly purpose: string }): string =>
  `${purpose}/${createHash("sha256").update(orderId).digest("hex")}`

const holdCompleteUpgrade = async () => {
  const order = createPolarOrder({ externalCustomerId: BUYER.id, productId: env.POLAR_PRODUCT_ID_CORE })
  const grant = grantPolarLicenseKey({ order, productId: env.POLAR_PRODUCT_ID_COMPLETE })
  await db.insert(license).values({
    id: crypto.randomUUID(),
    polarCustomerId: order.customer_id,
    polarLicenseKeyId: polarLicenseKeyOf(grant).id,
    polarOrderId: order.id,
    tier: LICENSE_TIER.COMPLETE,
    userId: BUYER.id,
  })
  const upgrade = createPolarOrder({
    externalCustomerId: BUYER.id,
    overrides: { metadata: upgradeMetadata({ order: order.id, tier: LICENSE_TIER.CORE }) },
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

it.each(REVOKED_LICENSE_STATUSES)("marks the licence bought with the order %s, records the order and tells the buyer", async (status) => {
  const { order } = await holdCompleteUpgrade()

  await endLicenseOrder({ polarOrderId: order.id, recipient: BUYER, status })

  await expect(getLicense(BUYER.id)).resolves.toMatchObject({ polarOrderId: order.id, status })
  await expect(revokedOrders()).resolves.toStrictEqual([{ polarOrderId: order.id }])
  expect(getSentEmails(BUYER.email).map(({ idempotencyKey: key }) => key)).toStrictEqual([
    idempotencyKey({ orderId: order.id, purpose: NOTICES[status].purpose }),
  ])
})

it.each(REVOKED_LICENSE_STATUSES)(
  "puts the licence back on the earlier tier and machine limit when its upgrade order ends %s, records the order and tells the buyer",
  async (status) => {
    const { grant, order, upgrade } = await holdCompleteUpgrade()

    await endLicenseOrder({ polarOrderId: upgrade.id, recipient: BUYER, status })

    await expect(getLicense(BUYER.id)).resolves.toMatchObject({
      polarOrderId: order.id,
      status: LICENSE_STATUS.ACTIVE,
      tier: LICENSE_TIER.CORE,
    })
    expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE])
    await expect(revokedOrders()).resolves.toStrictEqual([{ polarOrderId: upgrade.id }])
    expect(getSentEmails(BUYER.email).map(({ idempotencyKey: key }) => key)).toStrictEqual([
      idempotencyKey({ orderId: upgrade.id, purpose: NOTICES[status].upgrade }),
    ])
  },
)

it("records an order that bought neither the licence nor an upgrade of it, and changes nothing else", async () => {
  await holdCompleteUpgrade()
  const other = createPolarOrder({ externalCustomerId: BUYER.id, productId: env.POLAR_PRODUCT_ID_AGENCY })

  await endLicenseOrder({ polarOrderId: other.id, recipient: BUYER, status: LICENSE_STATUS.REVOKED })

  await expect(getLicense(BUYER.id)).resolves.toMatchObject({ status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.COMPLETE })
  await expect(revokedOrders()).resolves.toStrictEqual([{ polarOrderId: other.id }])
  expect(getSentEmails(BUYER.email)).toStrictEqual([])
})
