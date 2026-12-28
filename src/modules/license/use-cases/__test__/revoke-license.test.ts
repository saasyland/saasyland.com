import { beforeEach, describe, expect, it } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { grantLicense } from "~/src/modules/license/use-cases/grant-license"
import { revokeLicense } from "~/src/modules/license/use-cases/revoke-license"
import { user } from "~/src/modules/user/user.schema"

const USER_ID = "revoke-owner"
const ORDER_ID = "ord_1"

beforeEach(async () => {
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: "revoke@example.test", id: USER_ID, name: "Buyer" })
  await grantLicense({
    polarCustomerId: "cus_1",
    polarOrderId: ORDER_ID,
    purchaseCreatedAt: new Date(),
    tier: LICENSE.TIER.CORE,
    userId: USER_ID,
    withdrawalConsentAt: undefined,
  })
})

describe(revokeLicense, () => {
  it("revokes only the matching order and leaves a durable record on duplicate delivery", async () => {
    await revokeLicense({ polarOrderId: "unrelated", status: LICENSE.STATUS.REVOKED, userId: USER_ID })

    await expect(getLicense(USER_ID)).resolves.toMatchObject({ status: LICENSE.STATUS.ACTIVE })

    await revokeLicense({ polarOrderId: ORDER_ID, status: LICENSE.STATUS.REVOKED, userId: USER_ID })
    await revokeLicense({ polarOrderId: ORDER_ID, status: LICENSE.STATUS.REVOKED, userId: USER_ID })

    await expect(getLicense(USER_ID)).resolves.toMatchObject({ polarOrderId: ORDER_ID, status: LICENSE.STATUS.REVOKED })
  })

  it.each([
    ["before", [LICENSE.STATUS.REFUNDED, LICENSE.STATUS.REVOKED]],
    ["after", [LICENSE.STATUS.REVOKED, LICENSE.STATUS.REFUNDED]],
  ] as const)("keeps a refund when Polar revokes the benefit %s refunding the order", async (_order, statuses) => {
    await Array.fromAsync(statuses, (status) => revokeLicense({ polarOrderId: ORDER_ID, status, userId: USER_ID }))

    await expect(getLicense(USER_ID)).resolves.toMatchObject({ polarOrderId: ORDER_ID, status: LICENSE.STATUS.REFUNDED })
  })
})
